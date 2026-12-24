// Secondary slide-over subpage renderers (Snapshot detail, Remote bind, Preset migration diff,
// Save snapshot, Meta edit, Missing audit, Book picker, Confirmations, Entry editor,
// Appearance / DIY glass skin, and Settings / Backup) for Snapshot · 快照管家.

import {
  SNAPSHOT_ROUTES,
  analyzePresetMigration,
  buildPresetSyncOverrideTree,
  buildSnapshotPresetInspectModel,
  escapeHtml,
  formatWorldbookDisplay,
  groupWorldbooksByOrganizer,
  inspectSnapshotHealth,
  normalizeText,
  resolveSnapshotTargetCharId,
  splitSnapshotRoute,
  suggestSnapshotNames,
} from './core.js';
import {
  Host,
  buildCombinedCharNameMap,
  getOrganizerSettings,
} from './api.js';
import { ICONS } from './drawer.js';
import {
  SKIN_PRESETS,
  sanitizeSkinSettings,
} from './skin.js';
import { renderSnapshotCharSwitchOption } from './snapshot-char-switch.js';

function subHeadHtml(title, rightHtml = '') {
  return `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="返回">${ICONS.back}</button>
    <div class="snap-sub-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
    ${rightHtml}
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
  shell.elSubHead.innerHTML = subHeadHtml(snap.name, dirtyBadge);

  const subTabs = [
    { id: 'overview', label: '概览' },
    { id: 'worldbooks', label: '世界书' },
    { id: 'preset', label: '预设' },
    { id: 'regex', label: '正则' },
    { id: 'api', label: 'API' },
  ];
  const curTab = d.subTab || 'overview';
  let body = `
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

  if (curTab === 'overview') {
    const p = snap.scope.persona && snap.persona ? snap.persona : null;
    body += `
      <div class="snap-card">
        <div class="snap-section-title">快照信息</div>
        <div class="snap-note">分组：${escapeHtml(snap.group || '无')} · 备注：${escapeHtml(snap.note || '无')}</div>
        <div class="snap-row">
          <button type="button" class="snap-btn compact" id="snap-vs-edit-meta">${ICONS.edit}<span>改名 / 范围</span></button>
          <button type="button" class="snap-btn compact" id="snap-vs-bind-btn">${ICONS.link}<span>远程绑定</span></button>
        </div>
      </div>
      <div class="snap-card">
        <div class="snap-section-title"><span>User 人设</span><span class="snap-badge ${p ? 'accent' : ''}">${p ? '已包含' : '未包含'}</span></div>
        ${p ? `
          <div class="snap-note"><strong>${escapeHtml(p.name)}</strong>${p.versionName ? ` · 版本: ${escapeHtml(p.versionName)}` : ''}</div>
          <pre class="snap-pre">${escapeHtml(p.description || '空正文')}</pre>
        ` : '<div class="snap-note">此快照未包含 User 人设。</div>'}
      </div>
    `;
  } else if (curTab === 'worldbooks') {
    const wb = snap.scope.worldbooks && snap.worldbooks ? snap.worldbooks : null;
    if (!wb) {
      body += '<div class="snap-empty">此快照未包含世界书</div>';
    } else {
      const globalList = Array.isArray(wb.global) ? wb.global : [];
      body += `
        <div class="snap-card">
          <div class="snap-section-title">挂载关系</div>
          <div class="snap-note">全局：${globalList.length ? escapeHtml(globalList.join('、')) : '无'}</div>
          <div class="snap-note">角色主书：${escapeHtml(wb.char?.primary || '无')}</div>
          <div class="snap-note">角色附加书：${(wb.char?.additional || []).length ? escapeHtml(wb.char.additional.join('、')) : '无'}</div>
          <div class="snap-note">聊天书：${escapeHtml(wb.chat || '无')}</div>
        </div>
      `;
      const books = Object.keys(wb.entries || {});
      if (!books.length) {
        body += '<div class="snap-note">未记录具体条目开关状态</div>';
      } else {
        body += books.map(bk => {
          const bkEsc = escapeHtml(bk);
          const map = wb.entries[bk] || {};
          const keys = Object.keys(map);
          const onCnt = keys.filter(k => map[k]).length;
          const deleted = !state.worldbooks.includes(bk);
          const foldKey = `wb::${bk}`;
          const collapsed = d.foldMap[foldKey] !== false;
          const details = d.wbDetails?.[bk] || [];
          return `
            <div class="snap-group-box ${collapsed ? 'is-collapsed' : ''}">
              <div class="snap-group-head">
                <button type="button" class="snap-group-toggle" data-vs-wb-fold="${bkEsc}">
                  <span class="snap-group-chev">${ICONS.chevron}</span>
                  <span class="snap-group-name">${escapeHtml(bk)}</span>
                  ${deleted ? '<span class="snap-badge danger">已删</span>' : `<span class="snap-badge accent">${onCnt}/${keys.length}</span>`}
                </button>
              </div>
              <div class="snap-group-items">
                ${details.length ? details.map(e => {
                  const uidKey = String(e.uid);
                  const on = Object.prototype.hasOwnProperty.call(map, uidKey) ? !!map[uidKey] : !!e.enabled;
                  return `
                    <div class="snap-entry-row ${on ? 'is-on' : ''}">
                      <div class="snap-entry-text" style="padding:2px 0;">
                        <div class="snap-entry-name">${escapeHtml(e.name)}</div>
                      </div>
                      <button type="button" class="snap-switch" role="switch" aria-checked="${on}" data-vs-wb-toggle="${bkEsc}::${escapeHtml(uidKey)}"></button>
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
    if (!snap.scope.preset || !snap.preset) {
      body += '<div class="snap-empty">此快照未包含预设</div>';
    } else {
      const norm = Host.getPresetByNameNormalized(snap.preset.name) || state.livePresetNorm;
      const model = buildSnapshotPresetInspectModel(snap.preset, norm, { search: d.query || '' });
      body += `
        <div class="snap-card">
          <div class="snap-section-title">
            <span>预设：${escapeHtml(snap.preset.name || '当前')}</span>
            <span class="snap-badge accent">${model.effectiveOnTotal}/${model.totalPrompts}</span>
          </div>
          <div class="snap-input-wrap">
            ${ICONS.search}
            <input type="text" id="snap-vs-pr-search" spellcheck="false" placeholder="筛选预设条目…" value="${escapeHtml(d.query || '')}" />
          </div>
        </div>
        <div class="snap-entry-list">
          ${model.nodes.length ? model.nodes.map(node => {
            if (node.type === 'group') {
              const g = node.group;
              const gid = escapeHtml(g.id);
              const folded = d.foldMap[`pr::${g.id}`] !== false;
              return `
                <div class="snap-group-box ${folded ? 'is-collapsed' : ''} ${g.enabled ? '' : 'is-disabled'}">
                  <div class="snap-group-head">
                    <button type="button" class="snap-group-toggle" data-vs-prg-fold="${gid}">
                      <span class="snap-group-chev">${ICONS.chevron}</span>
                      <span class="snap-group-name">${escapeHtml(g.name)}</span>
                      <span class="snap-badge ${g.enabled ? 'accent' : ''}">${node.effectiveOnCount}/${node.totalCount}</span>
                    </button>
                    <button type="button" class="snap-switch" role="switch" aria-checked="${!!g.enabled}" data-vs-prg-toggle="${gid}"></button>
                  </div>
                  <div class="snap-group-items">
                    ${node.items.map(it => {
                      const pid = escapeHtml(it.id);
                      const selfOn = !!it.selfOn;
                      return `
                        <div class="snap-entry-row ${selfOn ? 'is-on' : ''}">
                          <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(it.name || it.id)}</div></div>
                          <button type="button" class="snap-switch" role="switch" aria-checked="${selfOn}" data-vs-pr-toggle="${pid}"></button>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }
            const it = node.prompt;
            const pid = escapeHtml(it.id);
            const selfOn = !!it.selfOn;
            return `
              <div class="snap-entry-row ${selfOn ? 'is-on' : ''}" style="background:var(--snap-card);border-radius:9px;border:1px solid var(--snap-line);">
                <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(it.name || it.id)}</div></div>
                <button type="button" class="snap-switch" role="switch" aria-checked="${selfOn}" data-vs-pr-toggle="${pid}"></button>
              </div>
            `;
          }).join('') : '<div class="snap-empty">没有匹配的预设条目</div>'}
        </div>
      `;
    }
  } else if (curTab === 'regex') {
    if (!snap.scope.regex || !snap.regex) {
      body += '<div class="snap-empty">此快照未包含正则开关</div>';
    } else {
      body += ['global', 'character', 'preset'].map(sc => {
        const label = sc === 'global' ? '全局' : sc === 'character' ? '角色' : '预设';
        const map = snap.regex[sc] || {};
        const ids = Object.keys(map);
        const onCnt = ids.filter(k => map[k]).length;
        return `
          <div class="snap-card">
            <div class="snap-section-title"><span>${label}正则</span><span class="snap-badge">${onCnt}/${ids.length}</span></div>
            ${ids.length ? ids.map(id => `
              <div class="snap-entry-row ${map[id] ? 'is-on' : ''}">
                <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(id)}</div></div>
                <button type="button" class="snap-switch" role="switch" aria-checked="${!!map[id]}" data-vs-rg-toggle="${sc}::${escapeHtml(id)}"></button>
              </div>
            `).join('') : '<div class="snap-note">无记录</div>'}
          </div>
        `;
      }).join('');
    }
  } else if (curTab === 'api') {
    if (!snap.scope.api || !snap.api) {
      body += '<div class="snap-empty">此快照未包含 API 配置</div>';
    } else {
      body += `
        <div class="snap-card">
          <div class="snap-section-title">API 连接信息（绝不保存密钥）</div>
          <div class="snap-note">连接配置：${escapeHtml(snap.api.profileName || '未绑定配置名')}</div>
          <div class="snap-note">来源：${escapeHtml(snap.api.source || '未知')}</div>
          <div class="snap-note">模型：${escapeHtml(snap.api.model || '未指定')}</div>
          ${snap.api.customUrl ? `<div class="snap-note">端点：${escapeHtml(snap.api.customUrl)}</div>` : ''}
        </div>
      `;
    }
  }

  const targetCharId = resolveSnapshotTargetCharId(snap, state.store.bindings);
  const targetChar = targetCharId && targetCharId !== state.charInfo?.id
    ? (state.characters || []).find(c => c.id === targetCharId)
    : null;
  body += renderSnapshotCharSwitchOption(targetChar, 'snap-vs-switch-char', d.switchChar);
  shell.elSubBody.innerHTML = body;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-vs-save-btn" ${d.dirty ? '' : 'disabled'}>${ICONS.save}<span>保存修改</span></button>
    <button type="button" class="snap-btn primary" id="snap-vs-apply-btn">${ICONS.play}<span>应用快照</span></button>
  `;
}

// =========================
// 2. Save Snapshot (saveSnapshot)
// =========================

export function renderSaveSnapshotSubpage(shell, state, d) {
  shell.elSubHead.innerHTML = subHeadHtml('保存新快照');
  const routeSplit = splitSnapshotRoute(d.name || '');
  const suggested = suggestSnapshotNames({
    charName: state.charInfo?.name,
    personaName: state.currentPersona?.name,
    presetName: state.loadedPresetName,
    group: d.group,
    existingNames: state.store.snapshots.map(s => s.name),
  });
  const names = Array.isArray(suggested?.suggestions) ? suggested.suggestions : [];
  const org = getOrganizerSettings();
  const q = normalizeText(d.bookQuery || '');
  const allBooks = state.worldbooks.filter(bk => !q || normalizeText(bk).includes(q));
  const selected = new Set(d.selectedBooks || []);

  const body = `
    <div class="snap-card">
      <label class="snap-field">
        <span>快照名称</span>
        <input type="text" class="snap-input" id="snap-ss-name" spellcheck="false" value="${escapeHtml(d.name || '')}" placeholder="输入快照标题…" />
      </label>
      ${names.length ? `
        <div class="snap-chip-strip">
          ${names.map(n => `<button type="button" class="snap-chip" data-ss-fill-name="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join('')}
        </div>
      ` : ''}
      <div class="snap-chip-strip">
        ${SNAPSHOT_ROUTES.map(rt => `<button type="button" class="snap-chip ${routeSplit.route === rt ? 'active' : ''}" data-ss-route="${escapeHtml(rt)}">${escapeHtml(rt)}</button>`).join('')}
      </div>
      <div class="snap-row">
        <label class="snap-field" style="flex:1;">
          <span>分组</span>
          <input type="text" class="snap-input" id="snap-ss-group" spellcheck="false" value="${escapeHtml(d.group || '')}" placeholder="可选分组" />
        </label>
        <label class="snap-field" style="flex:1.2;">
          <span>备注</span>
          <input type="text" class="snap-input" id="snap-ss-note" spellcheck="false" value="${escapeHtml(d.note || '')}" placeholder="可选说明" />
        </label>
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">包含内容（会记住你的默认勾选）</div>
      ${[
        ['persona', 'User 人设与内部版本'],
        ['worldbooks', '世界书开关与挂载关系'],
        ['preset', '预设条目与分组开关'],
        ['regex', '正则脚本开关'],
        ['api', 'API 配置与模型（不含密钥）'],
      ].map(([k, lbl]) => `
        <label class="snap-check-item">
          <input type="checkbox" data-ss-scope="${k}" ${d.scope[k] ? 'checked' : ''} />
          <span>${lbl}</span>
        </label>
      `).join('')}
    </div>

    ${d.scope.worldbooks ? `
      <div class="snap-card">
        <div class="snap-section-title"><span>收录世界书条目开关</span><span class="snap-badge accent">已选 ${selected.size}</span></div>
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-ss-book-search" spellcheck="false" placeholder="筛选世界书…" value="${escapeHtml(d.bookQuery || '')}" />
        </div>
        <div class="snap-scroll-list">
          ${allBooks.length ? allBooks.map(bk => {
            const fmt = formatWorldbookDisplay(bk, org, buildCombinedCharNameMap(org));
            return `
              <label class="snap-check-item">
                <input type="checkbox" data-ss-book="${escapeHtml(bk)}" ${selected.has(bk) ? 'checked' : ''} />
                <span>${escapeHtml(fmt.primary)}</span>
              </label>
            `;
          }).join('') : '<div class="snap-note">没有匹配的世界书</div>'}
        </div>
      </div>
    ` : ''}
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

export function renderEditSnapshotMetaSubpage(shell, d) {
  shell.elSubHead.innerHTML = subHeadHtml('编辑快照信息');
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <label class="snap-field"><span>快照名称</span><input type="text" class="snap-input" id="snap-em-name" spellcheck="false" value="${escapeHtml(d.name || '')}" /></label>
      <label class="snap-field"><span>分组</span><input type="text" class="snap-input" id="snap-em-group" spellcheck="false" value="${escapeHtml(d.group || '')}" /></label>
      <label class="snap-field"><span>备注</span><input type="text" class="snap-input" id="snap-em-note" spellcheck="false" value="${escapeHtml(d.note || '')}" /></label>
    </div>
    <div class="snap-card">
      <div class="snap-section-title">保留模块（取消勾选将移除对应数据）</div>
      ${[
        ['persona', 'User 人设', !!d.snapshot.persona],
        ['worldbooks', '世界书', !!d.snapshot.worldbooks],
        ['preset', '预设', !!d.snapshot.preset],
        ['regex', '正则', !!d.snapshot.regex],
        ['api', 'API 配置', !!d.snapshot.api],
      ].map(([k, lbl, hasData]) => `
        <label class="snap-check-item">
          <input type="checkbox" data-em-scope="${k}" ${d.scope[k] ? 'checked' : ''} ${hasData ? '' : 'disabled'} />
          <span>${lbl}${hasData ? '' : '（未录制）'}</span>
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

export function renderBindSnapshotSubpage(shell, state, d) {
  const snap = d.snapshot;
  shell.elSubHead.innerHTML = subHeadHtml(`绑定 · ${snap.name}`);
  const chars = Host.listAllCharacters();
  const q = normalizeText(d.charQuery || '');
  const filteredChars = chars.filter(c => !q || normalizeText(c.name).includes(q));
  const chats = Array.isArray(d.chats) ? d.chats : [];

  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">绑定到角色（进入该角色默认启用）</div>
      <div class="snap-input-wrap">
        ${ICONS.search}
        <input type="text" id="snap-bind-char-search" spellcheck="false" placeholder="搜索角色…" value="${escapeHtml(d.charQuery || '')}" />
      </div>
      <div class="snap-scroll-list" style="max-height:170px;">
        ${filteredChars.length ? filteredChars.map(c => {
          const boundId = state.store.bindings.characters[c.id];
          const isMine = boundId === snap.id;
          return `
            <div class="snap-entry-row is-on">
              <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(c.name)}</div></div>
              <button type="button" class="snap-btn compact ${isMine ? 'soft' : ''}" data-bind-char="${escapeHtml(c.id)}">${isMine ? '已绑定' : '绑定'}</button>
            </div>
          `;
        }).join('') : '<div class="snap-note">未找到角色</div>'}
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">免进聊天绑定聊天档</div>
      <div class="snap-row">
        <select class="snap-select" id="snap-bind-chat-char" style="flex:1;">
          <option value="">选择角色扫描聊天档…</option>
          ${chars.map(c => `<option value="${escapeHtml(c.avatar)}" ${d.selectedCharAvatar === c.avatar ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
        </select>
        <button type="button" class="snap-btn compact" id="snap-bind-scan-btn" ${d.selectedCharAvatar ? '' : 'disabled'}>${d.scanning ? '扫描中…' : '扫描'}</button>
      </div>
      <div class="snap-scroll-list" style="max-height:200px;">
        ${chats.length ? chats.map(ch => {
          const isMine = state.store.bindings.chats[ch.chatId] === snap.id;
          return `
            <div class="snap-entry-row is-on">
              <div class="snap-entry-text">
                <div class="snap-entry-name">${escapeHtml(ch.chatId)}</div>
                <div class="snap-entry-preview">${escapeHtml(ch.preview || `${ch.count} 条消息`)}</div>
              </div>
              <button type="button" class="snap-btn compact ${isMine ? 'soft' : ''}" data-bind-chat="${escapeHtml(ch.chatId)}">${isMine ? '已绑定' : '绑定'}</button>
            </div>
          `;
        }).join('') : `<div class="snap-note">${d.selectedCharAvatar ? '点击「扫描」读取该角色聊天记录' : '先在上方选择角色'}</div>`}
      </div>
    </div>
  `;
  shell.elSubFoot.innerHTML = '<button type="button" class="snap-btn soft" id="snap-sub-cancel-btn">完成</button>';
}

// =========================
// 5. Preset Migration / Diff Sync (presetSync)
// =========================

export function renderPresetSyncSubpage(shell, state, d) {
  shell.elSubHead.innerHTML = subHeadHtml('预设迁移与 Diff 同步');
  const presets = state.presets;
  const srcName = d.sourcePresetName || state.loadedPresetName;
  const dstName = d.targetPresetName || state.loadedPresetName;
  const targetSnaps = state.store.snapshots.filter(s => s.scope.preset && s.preset && (!srcName || s.preset.name === srcName));
  const selectedIds = new Set(d.selectedSnapshotIds || []);

  const srcNorm = Host.getPresetByNameNormalized(srcName);
  const dstNorm = Host.getPresetByNameNormalized(dstName);
  const analysis = d.analysis || (dstNorm ? analyzePresetMigration(targetSnaps, srcNorm, dstNorm) : null);
  d.analysis = analysis;

  const matchedCount = (analysis?.matchedById?.length || 0) + (analysis?.matchedByName?.length || 0);
  const newPrompts = analysis?.newPrompts || [];
  const removedPrompts = analysis?.unmatchedOldPrompts || [];

  const ovTree = dstNorm && newPrompts.length ? buildPresetSyncOverrideTree(dstNorm, newPrompts) : null;
  const existingOverrideNodes = ovTree?.nodes || [];

  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">
        <span>预设版本映射</span>
        ${state.lastPresetSyncUndo ? '<button type="button" class="snap-btn compact soft" id="snap-ps-undo-btn">撤销上次</button>' : ''}
      </div>
      <label class="snap-field"><span>源预设（旧）</span>
        <select class="snap-select" id="snap-ps-src">${presets.map(p => `<option value="${escapeHtml(p)}" ${p === srcName ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}</select>
      </label>
      <label class="snap-field"><span>目标预设（新）</span>
        <select class="snap-select" id="snap-ps-dst">${presets.map(p => `<option value="${escapeHtml(p)}" ${p === dstName ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}</select>
      </label>
    </div>

    ${analysis ? `
      <div class="snap-card">
        <div class="snap-section-title">Diff 摘要</div>
        <div class="snap-card-meta">
          <span class="snap-badge ok">匹配保留 ${matchedCount}</span>
          <span class="snap-badge accent">新增 ${newPrompts.length}</span>
          <span class="snap-badge warn">移除 ${removedPrompts.length}</span>
        </div>
        ${newPrompts.length ? `
          <div class="snap-note">新增条目（默认跟随目标预设开关，可在此调整）：</div>
          <div class="snap-scroll-list" style="max-height:150px;">
            ${newPrompts.map(it => {
              const dec = d.newDecisions[it.id];
              const on = dec ? !!dec.enabled : !!it.enabled;
              return `
                <div class="snap-entry-row is-on">
                  <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(it.name || it.id)}</div></div>
                  <button type="button" class="snap-switch" role="switch" aria-checked="${on}" data-ps-new-toggle="${escapeHtml(it.id)}"></button>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${removedPrompts.length ? `
          <details class="snap-details">
            <summary>查看将被移除的旧条目 (${removedPrompts.length})</summary>
            <div class="snap-note">${removedPrompts.map(x => escapeHtml(x.name || x.id)).join('、')}</div>
          </details>
        ` : ''}
        ${existingOverrideNodes.length ? `
          <details class="snap-details">
            <summary>可选：覆写已有条目开关 (${d.forceOverridePrompts ? Object.keys(d.forceOverridePrompts).length : 0} 项已覆写)</summary>
            <div class="snap-scroll-list" style="max-height:140px;">
              ${existingOverrideNodes.map(n => {
                const list = n.type === 'group' ? n.items : [n.prompt];
                return list.map(it => {
                  const hasOv = Object.prototype.hasOwnProperty.call(d.forceOverridePrompts, it.id);
                  const on = hasOv ? !!d.forceOverridePrompts[it.id] : !!it.enabled;
                  return `
                    <div class="snap-entry-row ${hasOv ? 'is-on' : ''}">
                      <div class="snap-entry-text"><div class="snap-entry-name">${escapeHtml(it.name || it.id)}</div></div>
                      <button type="button" class="snap-switch" role="switch" aria-checked="${on}" data-ps-force-toggle="${escapeHtml(it.id)}"></button>
                    </div>
                  `;
                }).join('');
              }).join('')}
            </div>
          </details>
        ` : ''}
      </div>
    ` : ''}

    <div class="snap-card">
      <div class="snap-section-title"><span>选择要同步的快照</span><span class="snap-badge accent">${selectedIds.size}/${targetSnaps.length}</span></div>
      <div class="snap-scroll-list" style="max-height:160px;">
        ${targetSnaps.length ? targetSnaps.map(s => `
          <label class="snap-check-item">
            <input type="checkbox" data-ps-snap="${escapeHtml(s.id)}" ${selectedIds.has(s.id) ? 'checked' : ''} />
            <span>${escapeHtml(s.name)} <span class="snap-badge">${escapeHtml(s.preset?.name || '')}</span></span>
          </label>
        `).join('') : '<div class="snap-note">没有使用该源预设的快照</div>'}
      </div>
    </div>
  `;

  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-sub-cancel-btn">关闭</button>
    <button type="button" class="snap-btn primary" id="snap-ps-apply-btn" ${selectedIds.size ? '' : 'disabled'}>执行迁移同步 (${selectedIds.size})</button>
  `;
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
  const switchCharHtml = renderSnapshotCharSwitchOption(targetChar, 'snap-ma-switch-char', d.switchChar);

  shell.elSubBody.innerHTML = (issues.length ? issues.map(it => `
    <div class="snap-card">
      <div class="snap-card-title">${ICONS.warn} ${escapeHtml(it.title)}</div>
      <div class="snap-note">${escapeHtml(it.detail)}</div>
      ${it.type === 'preset' ? `
        <select class="snap-select" id="snap-ma-preset-sel">
          <option value="">跳过或选择替代预设…</option>
          ${state.presets.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
        </select>
      ` : ''}
      ${it.type === 'persona' ? `
        <select class="snap-select" id="snap-ma-persona-sel">
          <option value="">跳过或选择替代 User…</option>
          ${state.personas.map(p => `<option value="${escapeHtml(p.avatar_id)}">${escapeHtml(p.name)}</option>`).join('')}
        </select>
      ` : ''}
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
      <div class="snap-note">应用「<strong>${escapeHtml(d.snapshot.name)}</strong>」时，发现当前已开启了快照中未记录的全局世界书：</div>
      <div class="snap-card-meta">${(diff.stray || []).map(b => `<span class="snap-badge warn">${escapeHtml(b)}</span>`).join('')}</div>
      <label class="snap-check-item">
        <input type="checkbox" id="snap-gbc-remember" />
        <span>记住我的选择（可在设置中修改）</span>
      </label>
    </div>
  `;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-gbc-cancel">取消</button>
    <button type="button" class="snap-btn soft" id="snap-gbc-merge">保留自挂</button>
    <button type="button" class="snap-btn primary" id="snap-gbc-replace">按快照覆盖</button>
  `;
}

export function renderBindingsConfirmSubpage(shell, d) {
  shell.elSubHead.innerHTML = subHeadHtml('世界书挂载恢复确认');
  const diff = d.diff;
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-note">快照「<strong>${escapeHtml(d.snapshot.name)}</strong>」记录的绑定与当前不同：</div>
      ${diff.changedPrimary ? `<div class="snap-note">• 角色主书：${escapeHtml(diff.curPrimary || '无')} → <strong>${escapeHtml(diff.snapPrimary || '无')}</strong></div>` : ''}
      ${diff.changedAdditional ? `<div class="snap-note">• 角色附加书 → <strong>${escapeHtml((diff.snapAdditional || []).join('、') || '无')}</strong></div>` : ''}
      ${diff.changedChat ? `<div class="snap-note">• 聊天书：${escapeHtml(diff.curChat || '无')} → <strong>${escapeHtml(diff.snapChat || '无')}</strong></div>` : ''}
      <label class="snap-check-item">
        <input type="checkbox" id="snap-bc-remember" />
        <span>记住我的选择（可在设置中修改）</span>
      </label>
    </div>
  `;
  shell.elSubFoot.innerHTML = `
    <button type="button" class="snap-btn" id="snap-bc-cancel">取消</button>
    <button type="button" class="snap-btn soft" id="snap-bc-keep">保持不变</button>
    <button type="button" class="snap-btn primary" id="snap-bc-restore">按快照恢复</button>
  `;
}

// =========================
// 8. Worldbook Picker (bookPicker)
// =========================

export function renderBookPickerSubpage(shell, state, d) {
  shell.elSubHead.innerHTML = subHeadHtml('选择世界书');
  const org = getOrganizerSettings();
  const charNameMap = buildCombinedCharNameMap(org);
  const grouped = groupWorldbooksByOrganizer(state.worldbooks, org, {
    pinned: state.store.settings.pinnedWorldbooks,
    globalBooks: state.globalWorldbooks,
    charBooks: state.charWorldbooks,
    chatBook: state.chatWorldbook,
    charNameMap,
    search: d.query || '',
  });
  const sections = grouped.sections || [];
  const activeGrp = d.groupFilter || '';

  let html = `
    <div class="snap-input-wrap" style="flex:0 0 auto;">
      ${ICONS.search}
      <input type="text" id="snap-bp-search" spellcheck="false" placeholder="搜索世界书或角色名…" value="${escapeHtml(d.query || '')}" />
    </div>
    <div class="snap-chip-strip">
      <button type="button" class="snap-chip ${activeGrp === '' ? 'active' : ''}" data-bp-grp="">全部</button>
      ${sections.map(sec => `<button type="button" class="snap-chip ${activeGrp === sec.id ? 'active' : ''}" data-bp-grp="${escapeHtml(sec.id)}">${escapeHtml(sec.name || sec.id)}</button>`).join('')}
    </div>
  `;

  const shownSections = sections.filter(sec => !activeGrp || sec.id === activeGrp);
  html += shownSections.map(sec => {
    const items = Array.isArray(sec.items) ? sec.items : [];
    if (!items.length) return '';
    return `
      <div class="snap-group-box">
        <div class="snap-group-head">
          <span class="snap-group-name">${escapeHtml(sec.name || sec.id)}</span>
          <span class="snap-badge">${items.length}</span>
        </div>
        <div class="snap-group-items">
          ${items.map(it => {
            const isCur = state.activeBook === it.name;
            return `
              <button type="button" class="snap-btn ${isCur ? 'primary' : ''}" style="justify-content:space-between;width:100%;" data-bp-pick="${escapeHtml(it.name)}">
                <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.displayTitle || it.name)}</span>
                ${it.subtitle ? `<span class="snap-badge">${escapeHtml(it.subtitle)}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  shell.elSubBody.innerHTML = html || '<div class="snap-empty">没有匹配的世界书</div>';
  shell.elSubFoot.innerHTML = '<button type="button" class="snap-btn" id="snap-sub-cancel-btn">关闭</button>';
}

// =========================
// 9. Appearance / DIY Liquid Glass Skin Panel (appearance)
// =========================

export function renderAppearanceSubpage(shell, state, d) {
  const st = state.store.settings;
  const skin = sanitizeSkinSettings(st.skin);
  const profiles = skin.cssProfiles || [];
  const activeProfile = profiles.find(p => p.id === (d.editingProfileId || skin.activeCssProfileId)) || null;
  const draftName = d.cssDraftName !== undefined ? d.cssDraftName : (activeProfile?.name || '我的样式');
  const draftCss = d.cssDraftText !== undefined ? d.cssDraftText : (activeProfile?.css || '');
  const bgClearArmed = shell.isConfirmArmed('clear-bg-img');
  const cssDelArmed = shell.isConfirmArmed('del-css-profile');

  shell.elSubHead.innerHTML = subHeadHtml('外观 / DIY 皮肤');

  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">贴边把手与快捷键</div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>显示贴边毛玻璃小耳朵</span>
        <button type="button" class="snap-switch" id="snap-app-show-handle" role="switch" aria-checked="${st.showHandle !== false}"></button>
      </div>
      <div class="snap-field">
        <span>贴边方向</span>
        <div class="snap-seg">
          <button type="button" data-app-handle-side="left" class="${st.handleSide !== 'right' ? 'active' : ''}">贴左</button>
          <button type="button" data-app-handle-side="right" class="${st.handleSide === 'right' ? 'active' : ''}">贴右</button>
        </div>
      </div>
      <div class="snap-note">快捷键：<strong>Alt + S</strong> 切换面板显隐 · <strong>Alt + Shift + R</strong> 紧急关闭自定义 CSS。</div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">预设材质一键切换</div>
      <div class="snap-preset-grid">
        ${SKIN_PRESETS.map(p => {
          const swatch = p.id === 'host'
            ? 'linear-gradient(135deg, #64748b 0%, #334155 50%, #94a3b8 100%)'
            : `linear-gradient(135deg, ${p.panelColor} 0%, ${p.accentColor} 100%)`;
          return `
            <button type="button" class="snap-preset-card ${skin.preset === p.id ? 'active' : ''}" data-skin-preset="${p.id}">
              <div class="snap-preset-swatch" style="background:${swatch};"></div>
              <div class="snap-preset-name">${escapeHtml(p.label)}</div>
              <div class="snap-preset-desc">${escapeHtml(p.desc)}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>自定义配色与磨砂参数</span>
        <button type="button" class="snap-btn compact" id="snap-skin-reset-btn">恢复默认</button>
      </div>
      <div class="snap-color-grid">
        <label class="snap-color-item">
          <span>面板主色</span>
          <input type="color" id="snap-skin-panel-color" value="${escapeHtml(skin.panelColor || (skin.preset === 'obsidian' ? '#131824' : '#f4f7fc'))}" />
          <span id="snap-skin-panel-hex">${escapeHtml(skin.panelColor || '跟随酒馆')}</span>
        </label>
        <label class="snap-color-item">
          <span>主文本色</span>
          <input type="color" id="snap-skin-ink-color" value="${escapeHtml(skin.inkColor || (skin.preset === 'obsidian' ? '#edf2fa' : '#172030'))}" />
          <span id="snap-skin-ink-hex">${escapeHtml(skin.inkColor || '跟随酒馆')}</span>
        </label>
        <label class="snap-color-item">
          <span>强调色</span>
          <input type="color" id="snap-skin-accent-color" value="${escapeHtml(skin.accentColor || '#2f6fed')}" />
          <span id="snap-skin-accent-hex">${escapeHtml(skin.accentColor || '跟随酒馆')}</span>
        </label>
      </div>

      <div class="snap-slider-row">
        <div class="snap-slider-head"><span>面板透明度</span><strong id="snap-skin-opacity-val">${skin.opacity}%</strong></div>
        <input type="range" id="snap-skin-opacity" min="15" max="100" step="1" value="${skin.opacity}" />
      </div>
      <div class="snap-slider-row">
        <div class="snap-slider-head"><span>毛玻璃模糊度</span><strong id="snap-skin-blur-val">${skin.blur}px</strong></div>
        <input type="range" id="snap-skin-blur" min="0" max="40" step="1" value="${skin.blur}" />
      </div>
      <div class="snap-slider-row">
        <div class="snap-slider-head"><span>遮罩浓度</span><strong id="snap-skin-backdrop-val">${skin.backdropOpacity}%</strong></div>
        <input type="range" id="snap-skin-backdrop" min="0" max="90" step="1" value="${skin.backdropOpacity}" />
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>面板专属背景图（IndexedDB）</span>
        <span class="snap-badge">${skin.hasBgImage ? '已设置' : '未设置'}</span>
      </div>
      <div class="snap-note">上传后会在本地离屏压缩并存入浏览器 IndexedDB，不占用酒馆配置文件体积。</div>
      <input type="file" id="snap-bg-file-input" accept="image/*" hidden />
      <div class="snap-row">
        <button type="button" class="snap-btn compact soft" id="snap-bg-upload-btn">${ICONS.upload}<span>上传背景图</span></button>
        <button type="button" class="snap-btn compact danger ${bgClearArmed ? 'armed' : ''}" id="snap-bg-clear-btn" ${skin.hasBgImage ? '' : 'disabled'}>${bgClearArmed ? '再点确认清除' : '清除背景图'}</button>
      </div>
      ${skin.hasBgImage ? `
        <div class="snap-slider-row">
          <div class="snap-slider-head"><span>背景图压暗</span><strong id="snap-skin-bgdim-val">${skin.bgDim}%</strong></div>
          <input type="range" id="snap-skin-bgdim" min="0" max="80" step="1" value="${skin.bgDim}" />
        </div>
      ` : ''}
    </div>

    <div class="snap-card">
      <div class="snap-section-title">
        <span>自定义 CSS 方案库</span>
        <button type="button" class="snap-switch" id="snap-css-enable-sw" role="switch" aria-checked="${!!skin.customCssEnabled}"></button>
      </div>
      <div class="snap-note">${ICONS.shield} 作用域仅限 Shadow DOM 内部。紧急关闭快捷键：<strong>Alt + Shift + R</strong></div>
      <div class="snap-row">
        <select class="snap-select" id="snap-css-profile-sel" style="flex:1;">
          ${profiles.length ? profiles.map(p => `<option value="${escapeHtml(p.id)}" ${activeProfile && p.id === activeProfile.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('') : '<option value="">暂无保存方案</option>'}
        </select>
        <button type="button" class="snap-btn compact" id="snap-css-new-btn">${ICONS.plus}<span>新建</span></button>
        <button type="button" class="snap-btn compact danger ${cssDelArmed ? 'armed' : ''}" id="snap-css-del-btn" ${activeProfile ? '' : 'disabled'}>${cssDelArmed ? '确认删' : ICONS.trash}</button>
      </div>
      <div class="snap-row">
        <input type="text" class="snap-input" id="snap-css-name-input" style="flex:1;" spellcheck="false" value="${escapeHtml(draftName)}" placeholder="方案名称" />
        <button type="button" class="snap-btn compact" id="snap-css-template-btn">${ICONS.code}<span>填入模板</span></button>
      </div>
      <textarea class="snap-textarea is-code" id="snap-css-code-input" spellcheck="false" placeholder="在此输入自定义 CSS（仅影响 Snapshot 抽屉内元素）…">${escapeHtml(draftCss)}</textarea>
      <input type="file" id="snap-css-import-file" accept=".json,application/json" hidden />
      <div class="snap-row">
        <button type="button" class="snap-btn compact" id="snap-css-import-btn">${ICONS.upload}<span>导入 JSON</span></button>
        <button type="button" class="snap-btn compact" id="snap-css-export-btn" ${profiles.length ? '' : 'disabled'}>${ICONS.backup}<span>导出 JSON</span></button>
        <div class="snap-spacer"></div>
        <button type="button" class="snap-btn compact primary" id="snap-css-save-btn">${ICONS.save}<span>保存并应用</span></button>
      </div>
    </div>
  `;

  shell.elSubFoot.innerHTML = '<button type="button" class="snap-btn soft" id="snap-sub-cancel-btn">完成</button>';
}

// =========================
// 10. Settings & Backup (settings)
// =========================

export function renderSettingsSubpage(shell, state) {
  const st = state.store.settings;
  shell.elSubHead.innerHTML = subHeadHtml('设置与备份');
  shell.elSubBody.innerHTML = `
    <div class="snap-card">
      <div class="snap-section-title">贴边把手与入口</div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>显示贴边毛玻璃小耳朵</span>
        <button type="button" class="snap-switch" id="snap-set-show-handle" role="switch" aria-checked="${st.showHandle !== false}"></button>
      </div>
      <div class="snap-field">
        <span>贴边方向</span>
        <div class="snap-seg">
          <button type="button" data-set-handle-side="left" class="${st.handleSide !== 'right' ? 'active' : ''}">贴左</button>
          <button type="button" data-set-handle-side="right" class="${st.handleSide === 'right' ? 'active' : ''}">贴右</button>
        </div>
      </div>
      <div class="snap-row">
        <button type="button" class="snap-btn compact" id="snap-set-reset-handle-y">重置把手高度 (38vh)</button>
      </div>
      <div class="snap-note">快捷键：<strong>Alt + S</strong> 切换面板显隐 · <strong>Alt + Shift + R</strong> 紧急关闭自定义 CSS。</div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>原生 User 界面显示内部版本栏</span>
        <button type="button" class="snap-switch" id="snap-set-native-bar" role="switch" aria-checked="${st.showNativePersonaBar !== false}"></button>
      </div>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">快照应用策略</div>
      <div class="snap-row" style="justify-content:space-between;">
        <span>切聊天/角色自动应用绑定快照</span>
        <button type="button" class="snap-switch" id="snap-set-auto-apply" role="switch" aria-checked="${st.autoApplyBindings !== false}"></button>
      </div>
      <label class="snap-field">
        <span>应用时若存在自挂全局世界书</span>
        <select class="snap-select" id="snap-set-global-mode">
          <option value="ask" ${st.globalBooksMode === 'ask' ? 'selected' : ''}>每次询问</option>
          <option value="merge" ${st.globalBooksMode === 'merge' ? 'selected' : ''}>保留自挂世界书</option>
          <option value="replace" ${st.globalBooksMode === 'replace' ? 'selected' : ''}>按快照覆盖</option>
        </select>
      </label>
      <label class="snap-field">
        <span>应用时若角色/聊天书绑定不同</span>
        <select class="snap-select" id="snap-set-binding-mode">
          <option value="ask" ${st.bindingRestoreMode === 'ask' ? 'selected' : ''}>每次询问</option>
          <option value="restore" ${st.bindingRestoreMode === 'restore' ? 'selected' : ''}>自动恢复快照绑定</option>
          <option value="keep" ${st.bindingRestoreMode === 'keep' ? 'selected' : ''}>保持当前绑定不变</option>
        </select>
      </label>
    </div>

    <div class="snap-card">
      <div class="snap-section-title">数据备份（JSON）</div>
      <div class="snap-note">存档键：<code>snapshot_ext_store</code> · 绝不含 API 密钥。</div>
      <input type="file" id="snap-import-store-file" accept=".json,application/json" hidden />
      <div class="snap-row">
        <button type="button" class="snap-btn compact soft" id="snap-export-store-btn">${ICONS.backup}<span>导出全部快照</span></button>
        <button type="button" class="snap-btn compact" id="snap-import-store-btn">${ICONS.upload}<span>导入备份</span></button>
      </div>
    </div>
  `;
  shell.elSubFoot.innerHTML = '<button type="button" class="snap-btn soft" id="snap-sub-cancel-btn">完成</button>';
}
