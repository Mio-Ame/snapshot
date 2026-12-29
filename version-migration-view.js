import { createActionGate } from './action-gate.js';
import { Host, persistStore, runWithConcurrency } from './api.js';
import { buildPresetRenderNodes, escapeHtml, formatActionError, formatTimeShort, formatUserError, normalizeText } from './core.js';
import { ICONS } from './drawer.js';
import { loadMediaBlob } from './skin.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { buildCharacterSelectorItems, buildPresetSelectorItems } from './selector-model.js';
import { withPreservedScroll } from './scroll-preserve.js';
import { bindImeSearchRoot } from './ime-search.js';
import { DEFAULT_PAGE_SIZE, bindPaginationEvents, loadSavedPageSize, paginateList, renderPaginationBar } from './pagination.js';
import {
  applyMigration,
  buildCharacterMigrationSummary,
  characterVersionLabels,
  countSourceReferences,
  migrationSnapshots,
  migrationSources,
  planCharacterUpgrade,
  planPresetUpgrade,
  undoMigration,
} from './version-migration.js';
import { buildCharacterVersionDiffModel, buildPresetVersionDiffModel } from './version-diff.js';
import { openVersionDiffModal } from './version-diff-modal.js';

const CHAR_MIGRATION_HINT = '将旧卡方案一键换绑到新导入的角色卡。';

function resetSelection(state, page, mode, source = '') {
  const sources = migrationSources(state.store, mode, state.characters);
  page.mode = mode;
  page.source = sources.has(source) ? source : (sources.keys().next().value || '');
  page.target = '';
  page.excluded = new Set();
  page.affectedPage = 1;
  page.selectionRevision = (page.selectionRevision || 0) + 1;
  page.loadingDiff = false;
  page.result = '';
  page.lastReport = null;
  page.previewCatalog = null;
  page.presetOverrides = {};
  page.inspectSnapshotId = '';
  page.inspectFilter = 'all';
  page.inspectSearch = '';
  page.inspectExpandedIds = new Set();
  page.inspectFoldMap = {};
}

function getCharById(state, id) {
  if (!id) return null;
  return (state.characters || []).find(c => c.id === id) || null;
}

function preview(state, page, { apply = false, inspectId = page.inspectSnapshotId } = {}) {
  const character = page.mode === 'character';
  const targets = character
    ? characterVersionLabels(state.characters)
    : new Map(state.presets.map(name => [name, name]));
  if (!character) targets.delete(page.source);
  const sourceChar = character ? getCharById(state, page.source) : null;
  const oldPrimaryWorldbook = sourceChar?.primaryWorldbook || '';
  const affected = migrationSnapshots(state.store, page.mode, page.source, { oldPrimaryWorldbook });
  const selected = affected.filter(snap => !page.excluded.has(snap.id));
  const vmPageSize = page.affectedPageSize || loadSavedPageSize('vm', state.store.settings?.pageSize || DEFAULT_PAGE_SIZE);
  const pageItems = paginateList(affected, page.affectedPage || 1, vmPageSize);
  const toSummarize = apply ? selected : (inspectId ? affected.filter(snap => snap.id === inspectId) : pageItems.items);
  const target = targets.has(page.target) ? page.target : '';
  const destinationPreset = !character && target ? Host.getPresetByNameNormalized(target, { disk: true }) : null;
  const sourcePreset = destinationPreset && state.presets.includes(page.source)
    ? Host.getPresetByNameNormalized(page.source, { disk: true })
    : null;
  const overridesMap = page.presetOverrides || {};
  const upgrades = destinationPreset
    ? new Map(toSummarize.map(snap => [
        snap.id,
        planPresetUpgrade(snap, sourcePreset, target, destinationPreset, overridesMap[snap.id] || null),
      ]))
    : new Map();
  const targetChar = character && target ? getCharById(state, target) : null;
  const charSummaries = character && targetChar
    ? new Map(toSummarize.map(snap => [
        snap.id,
        buildCharacterMigrationSummary(state.store, snap, page.source, targetChar, page.previewCatalog, { oldPrimaryWorldbook }),
      ]))
    : new Map();
  const defaultId = character ? state.store.bindings.characters[page.source] : '';
  const isInPlace = character && !!target && target === page.source;
  const newPrimaryWorldbook = page.previewCatalog?.worldbooks?.primary
    || targetChar?.primaryWorldbook
    || '';
  return {
    targets, target, sourceChar, targetChar, destinationPreset, sourcePreset,
    affected, selected, pageItems, upgrades, charSummaries, defaultId, isInPlace,
    oldPrimaryWorldbook, newPrimaryWorldbook,
    ready: !!(target && selected.length && !page.applying && (character || destinationPreset)),
  };
}

function buildVersionItems(state, page, { includeSources = false, excludeId = '', cachedThumbUrls = null } = {}) {
  const sources = includeSources ? migrationSources(state.store, page.mode, state.characters) : null;
  const sourceCounts = sources
    ? new Map([...sources.keys()].map(id => [id, countSourceReferences(state.store, page.mode, id)]))
    : null;
  if (page.mode === 'character') {
    const allItems = buildCharacterSelectorItems(state.characters, state.store.charMeta, {
      bindings: state.store.bindings,
      snapshots: state.store.snapshots,
      activeCharId: state.charInfo?.id || '',
      extraSources: sources,
      sourceCounts,
      cachedThumbUrls,
      sameIdTarget: includeSources ? '' : page.source,
    });
    if (includeSources && sources) {
      return allItems.filter(it => sources.has(it.id));
    }
    return allItems;
  }
  const allItems = buildPresetSelectorItems(state.presets, {
    loadedPresetName: state.loadedPresetName,
    extraSources: sources,
    sourceCounts,
  });
  if (includeSources && sources) {
    return allItems.filter(it => sources.has(it.id));
  }
  return allItems.filter(it => it.id !== excludeId);
}

function describeTriggerItem(items, selectedId, placeholder) {
  const found = items.find(it => it.id === selectedId);
  if (!found) return { valueLabel: '', subtitle: '', avatarUrl: '', initial: '', badge: '', placeholder };
  return {
    valueLabel: found.name,
    subtitle: found.subtitle || found.disambig || '',
    avatarUrl: found.avatarUrl || '',
    initial: found.initial || '',
    badge: found.deleted ? '酒馆已删除' : (found.versionLabel || ''),
    placeholder,
  };
}

function renderReportSummaryHtml(summaryText) {
  return `<span class="snap-vm-diff-names">${escapeHtml(summaryText)}</span>`;
}

function buildPresetReportSummary(match) {
  if (!match) return '';
  return `继承 ${match.carried} · 新增 ${match.added} · 移除 ${match.removed}`;
}

function buildCharReportSummary(summary) {
  if (!summary) return '';
  const parts = [`${summary.fromName} → ${summary.toName}`];
  if (summary.affectedBindings) parts.push(`受影响绑定 ${summary.affectedBindings} 项`);
  if (summary.primaryBookFrom !== summary.primaryBookTo && (summary.primaryBookFrom || summary.primaryBookTo)) {
    parts.push(`主世界书：${summary.primaryBookFrom || '无'} → ${summary.primaryBookTo || '无'}`);
  }
  const r = summary.regexDiff;
  if (r && (r.carried.length || r.added.length || r.removed.length)) {
    parts.push(`正则：继承 ${r.carried.length} · 新增 ${r.added.length} · 移除 ${r.removed.length}`);
  }
  return parts.join(' · ');
}

function renderFullPresetInspector(shell, state, page, view) {
  const snap = view.affected.find(s => s.id === page.inspectSnapshotId);
  const match = snap ? view.upgrades.get(snap.id) : null;
  if (!snap || !match || !view.destinationPreset) {
    page.inspectSnapshotId = '';
    return false;
  }
  const addedIds = new Set((match.details?.added || []).map(x => x.id));
  const removedList = match.details?.removed || [];
  const enabledMap = match.updated?.preset?.prompts || {};
  const q = normalizeText(page.inspectSearch || '');
  const filterMode = page.inspectFilter || 'all';
  const foldMap = page.inspectFoldMap || {};
  const expIds = page.inspectExpandedIds instanceof Set ? page.inspectExpandedIds : new Set();

  const prompts = (view.destinationPreset.prompts || []).map(p => {
    const isAdded = addedIds.has(p.id);
    const nextEnabled = Object.prototype.hasOwnProperty.call(enabledMap, p.id) ? !!enabledMap[p.id] : !!p.enabled;
    const origEnabled = Object.prototype.hasOwnProperty.call(snap.preset?.prompts || {}, p.id) ? !!snap.preset.prompts[p.id] : null;
    const switchChanged = !isAdded && origEnabled !== null && origEnabled !== nextEnabled;
    const status = isAdded ? 'added' : (switchChanged ? 'diff' : 'carried');
    return { ...p, enabled: nextEnabled, _status: status };
  });
  const diffCount = prompts.filter(p => p._status === 'added' || p._status === 'diff').length + removedList.length;
  const onCount = prompts.filter(p => p.enabled).length;
  const filteredPrompts = prompts.filter(p => {
    if (filterMode === 'diff' && p._status !== 'added' && p._status !== 'diff') return false;
    if (filterMode === 'added' && p._status !== 'added') return false;
    if (filterMode === 'on' && !p.enabled) return false;
    if (filterMode === 'removed') return false;
    if (q && !normalizeText(`${p.name} ${p.id} ${p.content || ''}`).includes(q)) return false;
    return true;
  });
  const renderedNodes = buildPresetRenderNodes({ ...view.destinationPreset, prompts: filteredPrompts }, { foldState: foldMap });
  const nodes = Array.isArray(renderedNodes) ? renderedNodes : (Array.isArray(renderedNodes?.nodes) ? renderedNodes.nodes : []);
  const visibleRemoved = (filterMode === 'all' || filterMode === 'diff' || filterMode === 'removed')
    ? (q ? removedList.filter(r => normalizeText(`${r.name} ${r.id}`).includes(q)) : removedList)
    : [];

  const renderPromptRow = (p, inside = false) => {
    const pid = escapeHtml(p.id);
    const isExp = expIds.has(p.id);
    const badgeClass = p._status === 'added' ? 'is-added' : (p._status === 'diff' ? 'is-diff' : 'is-carried');
    const badgeText = p._status === 'added' ? '新增' : (p._status === 'diff' ? '已微调' : '继承');
    return `
      <div class="snap-entry-wrap ${inside ? 'snap-preset-member' : ''} ${isExp ? 'is-expanded' : ''}">
        <div class="snap-entry-row ${p.enabled ? 'is-on' : ''}">
          <button type="button" class="snap-entry-main" data-vm-pr-expand="${pid}">
            <span class="snap-entry-chev" aria-hidden="true">${ICONS.chevron}</span>
            <span class="snap-entry-text">
              <span class="snap-entry-name">${escapeHtml(p.name || p.id)} <span class="snap-vm-row-badge ${badgeClass}">${badgeText}</span></span>
            </span>
          </button>
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!p.enabled}" data-vm-pr-toggle="${pid}" data-original-on="${snap.preset?.prompts?.[p.id] == null ? '' : !!snap.preset.prompts[p.id]}" aria-label="切换 ${escapeHtml(p.name || p.id)}"></button>
        </div>
        ${isExp ? `<div class="snap-inline-panel"><pre class="snap-pre snap-vs-pr-content">${escapeHtml(p.content || '（空内容）')}</pre></div>` : ''}
      </div>
    `;
  };

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-vm-inspect-back" aria-label="返回迁移预览">${ICONS.back}</button>
    <div class="snap-sub-title">预览新版预设 · ${escapeHtml(snap.name)}</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>`;
  shell.elSubBody.innerHTML = `
    <div class="snap-vm-inspector-sheet">
      <div class="snap-card" style="gap:8px;">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-vm-pr-search" spellcheck="false" placeholder="搜索新版预设条目名或正文…" value="${escapeHtml(page.inspectSearch || '')}" />
        </div>
        <div class="snap-chip-strip">
          <button type="button" class="snap-chip ${filterMode === 'all' ? 'active' : ''}" data-vm-pr-filter="all">全部 (${prompts.length})</button>
          <button type="button" class="snap-chip ${filterMode === 'diff' ? 'active' : ''}" data-vm-pr-filter="diff" data-count="${diffCount}">仅差异 (${diffCount})</button>
          <button type="button" class="snap-chip ${filterMode === 'added' ? 'active' : ''}" data-vm-pr-filter="added">仅新版 (${addedIds.size})</button>
          <button type="button" class="snap-chip ${filterMode === 'removed' ? 'active' : ''}" data-vm-pr-filter="removed">已移除 (${removedList.length})</button>
          <button type="button" class="snap-chip ${filterMode === 'on' ? 'active' : ''}" data-vm-pr-filter="on" data-count="${onCount}">只看已开 (${onCount})</button>
        </div>
      </div>
      ${filterMode !== 'removed' ? `
        <div class="snap-entry-list">
          ${nodes.map(node => {
            if (node.type === 'group') {
              const g = node.group;
              const gid = escapeHtml(g.id);
              const folded = foldMap[g.id] === true;
              return `
                <div class="snap-group-box ${folded ? 'is-collapsed' : ''}">
                  <div class="snap-group-head">
                    <button type="button" class="snap-group-toggle" data-vm-prg-fold="${gid}">
                      <span class="snap-group-chev" aria-hidden="true">${ICONS.chevron}</span>
                      <span class="snap-group-name">${escapeHtml(g.name)}</span>
                      <span class="snap-badge">${node.items.length}</span>
                    </button>
                  </div>
                  <div class="snap-group-items">${folded ? '' : node.items.map(it => renderPromptRow(it, true)).join('')}</div>
                </div>
              `;
            }
            return renderPromptRow(node.prompt, false);
          }).join('') || '<div class="snap-empty">没有匹配的新版预设条目</div>'}
        </div>
      ` : ''}
      ${visibleRemoved.length ? `
        <div class="snap-card">
          <div class="snap-section-title">已移除（旧版有 · 新版已删） <span class="snap-badge warn">${visibleRemoved.length}</span></div>
          <div class="snap-vm-diff-names">${visibleRemoved.length} 条已移除（可在「对比变动」独立弹窗中逐条查看）</div>
        </div>
      ` : (filterMode === 'removed' ? '<div class="snap-empty">无已移除条目</div>' : '')}
    </div>
  `;
  shell.elSubFoot.innerHTML = `<button type="button" class="snap-btn primary" id="snap-vm-inspect-back">保存微调并返回</button>`;
  return true;
}

export function revokeMigrationThumbs(page) {
  if (!page) return;
  page.thumbSeq = (page.thumbSeq || 0) + 1;
  if (!page.cachedThumbUrls) return;
  for (const url of page.cachedThumbUrls.values()) {
    try { URL.revokeObjectURL(url); } catch (err) { console.warn('[Chrono] 缩略图释放失败', err); }
  }
  page.cachedThumbUrls.clear();
}

export function renderVersionMigration(shell, state, page) {
  withPreservedScroll(shell.elSubpage, () => {
    renderVersionMigrationInner(shell, state, page);
  });
}

function renderVersionMigrationInner(shell, state, page) {
  const view = preview(state, page);
  if (page.inspectSnapshotId && page.mode === 'preset') {
    if (renderFullPresetInspector(shell, state, page, view)) return;
  }

  const sourceItems = buildVersionItems(state, page, { includeSources: true, cachedThumbUrls: page.cachedThumbUrls });
  const targetItems = buildVersionItems(state, page, { includeSources: false, excludeId: page.source });
  const srcTrigger = describeTriggerItem(sourceItems, page.source, '选择旧版本');
  const dstTrigger = describeTriggerItem(targetItems, view.target, page.mode === 'character' ? '选择新版本角色卡' : '选择新版本');
  const targetDefault = page.mode === 'character' && view.target && !view.isInPlace
    ? state.store.bindings.characters[view.target]
    : '';
  const replacesDefault = targetDefault && targetDefault !== view.defaultId
    && view.selected.some(snap => snap.id === view.defaultId);
  const canCompareChar = page.mode === 'character' && !!(page.source && view.target);
  const wbChanged = page.mode === 'character' && view.target
    && view.oldPrimaryWorldbook !== view.newPrimaryWorldbook
    && (view.oldPrimaryWorldbook || view.newPrimaryWorldbook);

  const affected = view.pageItems;
  page.affectedPage = affected.page;
  const report = page.lastReport;
  const resultHtml = page.result ? `
    <div class="snap-card" role="status" style="gap:8px;">
      <div class="snap-row" style="justify-content:space-between;flex-wrap:wrap;">
        <span style="font-size:13px;font-weight:600;color:var(--snap-ok);">${escapeHtml(page.result)}</span>
        ${report?.mode === 'preset' && report.snapshotIds?.length ? `<button type="button" class="snap-btn compact soft" data-vm-open-scheme-preset="${escapeHtml(report.snapshotIds[0])}">打开方案预设核对</button>` : ''}
      </div>
      ${report?.entries?.length ? `
        <details class="snap-details">
          <summary><span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span><span>查看本次变动详情</span></summary>
          <div class="snap-vm-report">
            ${report.entries.map(ent => `
              <div class="snap-vm-diff-group">
                <div class="snap-vm-diff-title">${escapeHtml(ent.name)}</div>
                ${renderReportSummaryHtml(ent.summary)}
              </div>
            `).join('')}
          </div>
        </details>
      ` : ''}
    </div>
  ` : '';

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button>
    <div class="snap-sub-title">版本升级迁移</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>`;
  shell.elSubBody.innerHTML = `
    <div class="snap-seg" aria-label="迁移类型">
      ${[['preset', '预设换新版'], ['character', '角色卡换新版']].map(([mode, label]) =>
        `<button type="button" class="${page.mode === mode ? 'active' : ''}" aria-pressed="${page.mode === mode}" data-vm-mode="${mode}">${label}</button>`,
      ).join('')}
    </div>
    ${page.mode === 'character' ? `<p class="snap-note" style="margin:0;padding:0 2px;line-height:1.5;">${CHAR_MIGRATION_HINT}</p>` : ''}
    ${resultHtml}
    <section class="snap-card snap-migration-step">
      <h3>1. 选择版本</h3>
      <div class="snap-migration-versions-stack">
        <div class="snap-field">
          <span>旧版本</span>
          ${renderGlassSelectTrigger({ id: 'snap-vm-source-btn', ...srcTrigger })}
        </div>
        <div class="snap-migration-arrow" aria-hidden="true">↓</div>
        <div class="snap-field">
          <span>新版本</span>
          ${renderGlassSelectTrigger({ id: 'snap-vm-target-btn', ...dstTrigger })}
        </div>
      </div>
      ${canCompareChar ? `
        <div class="snap-vm-compare-bar">
          <span class="snap-vm-compare-bar-text">直接读取新旧原卡数据对比（开场白 / 世界书 / 正文 / 正则脚本）</span>
          <button type="button" class="snap-btn compact primary" id="snap-vm-compare-btn" ${page.loadingDiff ? 'disabled' : ''}>${page.loadingDiff ? '正在读取…' : '对比新旧版本变化'}</button>
        </div>
      ` : ''}
    </section>
    <section class="snap-card snap-migration-step">
      <h3>2. 影响预览 <span class="snap-badge">${view.selected.length}/${view.affected.length}</span></h3>
      <p class="snap-note">${view.isInPlace ? '同步重新匹配该角色卡的正则与主/附加世界书条目开关，保留默认绑定不变。' : '仅更新方案内的引用和绑定。酒馆原预设、原角色卡保持原状。'}</p>
      ${wbChanged ? `<p class="snap-note" style="color:var(--snap-accent);">新卡将同步切换主世界书引用：「${escapeHtml(view.oldPrimaryWorldbook || '无')}」→「${escapeHtml(view.newPrimaryWorldbook || '无')}」（按条目标题自动继承开关）。</p>` : ''}
      ${replacesDefault ? '<p class="snap-note">选中的旧默认方案将替换新版角色卡的现有默认关联。</p>' : ''}
      ${page.mode === 'preset' && view.target && !view.upgrades.size && view.affected.length
        ? '<p class="snap-note">暂时无法读取新版预设。</p>' : ''}
      <div class="snap-migration-list">
        ${affected.items.map(snap => {
          const match = view.upgrades.get(snap.id);
          const charSum = view.charSummaries.get(snap.id);
          const sid = escapeHtml(snap.id);
          const summary = match
            ? buildPresetReportSummary(match)
            : (charSum
              ? buildCharReportSummary(charSum)
              : (snap.id === view.defaultId ? (view.isInPlace ? '同步清理默认方案' : '旧版角色的默认方案') : ''));
          const metaLine = [snap.group ? `分组：${snap.group}` : '', formatTimeShort(snap.updatedAt)].filter(Boolean).join(' · ');
          const canDiffCard = !!(match || canCompareChar);
          return `
            <div class="snap-vm-item-card">
              <div class="snap-vm-item-head">
                <label class="snap-check-item snap-vm-item-check" title="${escapeHtml(snap.name)}">
                  <input type="checkbox" data-vm-snapshot="${sid}" ${page.excluded.has(snap.id) ? '' : 'checked'} />
                  <span class="snap-badge accent snap-vm-scheme-badge">方案</span>
                  <span class="snap-vm-item-title">${escapeHtml(snap.name)}</span>
                </label>
                <div class="snap-vm-head-actions">
                  ${match ? `<button type="button" class="snap-btn compact soft snap-vm-inspect-btn" data-vm-inspect-preset="${sid}" title="预览并微调迁移后新版预设的条目开关">微调开关</button>` : `<button type="button" class="snap-btn compact soft snap-vm-inspect-btn" data-vm-view-snap="${sid}" title="查看该方案详情">原方案</button>`}
                </div>
              </div>
              <div class="snap-vm-item-meta">${escapeHtml(metaLine)}</div>
              ${(summary || canDiffCard) ? `
                <div class="snap-vm-item-foot">
                  <span class="snap-vm-item-summary">${escapeHtml(summary)}</span>
                  ${canDiffCard ? `<button type="button" class="snap-btn compact snap-vm-diff-btn" data-vm-diff-snapshot="${sid}" ${page.loadingDiff ? 'disabled' : ''}>对比变动</button>` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('') || '<p class="snap-note">没有可迁移的方案</p>'}
      </div>
      ${renderPaginationBar({ key: 'vm', page: affected.page, totalItems: affected.totalItems, totalPages: affected.totalPages, pageSize: page.affectedPageSize || loadSavedPageSize('vm', state.store.settings?.pageSize || DEFAULT_PAGE_SIZE), showPageSize: true })}
    </section>
    <section class="snap-card snap-migration-step">
      <h3>3. 安全执行</h3>
      <p class="snap-note">更新前自动保存「迁移前方案备份」。</p>
    </section>`;
  shell.elSubFoot.innerHTML = `
    ${state.store.migrationBackup ? '<button type="button" class="snap-btn" id="snap-vm-undo">一键撤销本次迁移</button>' : ''}
    <button type="button" class="snap-btn primary" id="snap-vm-apply" ${view.ready ? '' : 'disabled'}>${page.applying ? '正在迁移…' : `更新这 ${view.selected.length} 份方案`}</button>`;
}

export function bindVersionMigrationEvents(shell, state, { renderHome, glassSelector, openSchemePreset, openSnapshotDetail, signal }) {
  function refreshVersions() {
    state.presets = Host.listPresets();
    state.characters = Host.listAllCharacters();
  }

  async function launchCharacterDiffModal(page, sourceId, targetId) {
    if (!sourceId || !targetId || page.loadingDiff) return;
    const revision = page.selectionRevision;
    const isCurrent = () => shell.getSubpage() === page && page.source === sourceId
      && page.target === targetId && page.selectionRevision === revision;
    page.loadingDiff = true;
    renderVersionMigration(shell, state, page);
    try {
      const [oldCard, newCard] = await Promise.all([
        Host.fetchRawCharacterCard ? Host.fetchRawCharacterCard(sourceId) : null,
        Host.fetchRawCharacterCard ? Host.fetchRawCharacterCard(targetId) : null,
      ]);
      if (!isCurrent()) return;
      const oldMeta = getCharById(state, sourceId);
      const newMeta = getCharById(state, targetId);
      const oldBookName = oldCard?.primaryWorldbook || oldMeta?.primaryWorldbook || '';
      const newBookName = newCard?.primaryWorldbook || newMeta?.primaryWorldbook || '';
      const [oldBookData, newBookData] = await Promise.all([
        oldBookName && Host.fetchWorldInfoUncached ? Host.fetchWorldInfoUncached(oldBookName) : null,
        newBookName && Host.fetchWorldInfoUncached ? Host.fetchWorldInfoUncached(newBookName) : null,
      ]);
      const oldRegexes = oldCard?.regex_scripts?.length
        ? oldCard.regex_scripts
        : (Host.getCharacterRegexCatalog ? Host.getCharacterRegexCatalog(sourceId) : null);
      const newRegexes = newCard?.regex_scripts?.length
        ? newCard.regex_scripts
        : (Host.getCharacterRegexCatalog ? Host.getCharacterRegexCatalog(targetId) : null);

      const fallbackOld = oldCard || { id: sourceId, name: oldMeta?.name || sourceId };
      const fallbackNew = newCard || { id: targetId, name: newMeta?.name || targetId };
      const model = buildCharacterVersionDiffModel(fallbackOld, fallbackNew, {
        oldLabel: oldMeta?.name || fallbackOld.name || sourceId,
        newLabel: newMeta?.name || fallbackNew.name || targetId,
        oldBookData: oldBookData || fallbackOld.character_book || null,
        newBookData: newBookData || fallbackNew.character_book || null,
        oldRegexes: Array.isArray(oldRegexes) ? oldRegexes : null,
        newRegexes: Array.isArray(newRegexes) ? newRegexes : null,
      });
      if (isCurrent()) openVersionDiffModal(shell, model);
    } catch (err) {
      if (isCurrent()) shell.toast?.(`读取角色卡对比数据失败：${formatUserError(err, '请稍后重试')}`, 'error');
    } finally {
      if (page.selectionRevision === revision) page.loadingDiff = false;
      if (isCurrent()) renderVersionMigration(shell, state, page);
    }
  }

  bindPaginationEvents(shell.elSubpage, {
    key: 'vm', signal,
    onPageChange: next => { const p = shell.getSubpage(); if (p?.type === 'versionMigration') { p.affectedPage = next; renderVersionMigration(shell, state, p); } },
    onPageSizeChange: nextSize => { const p = shell.getSubpage(); if (p?.type === 'versionMigration') { p.affectedPageSize = nextSize; p.affectedPage = 1; renderVersionMigration(shell, state, p); } },
  });

  bindImeSearchRoot(shell.elSubpage, {
    debounceMs: 120,
    signal,
    matchInput: el => el?.id === 'snap-vm-pr-search',
    onFilter: (el, val) => {
      const page = shell.getSubpage();
      if (page?.type !== 'versionMigration' || !page.inspectSnapshotId) return;
      page.inspectSearch = val;
      const searchWasFocused = shell.shadow.activeElement === el;
      renderVersionMigration(shell, state, page);
      if (searchWasFocused) {
        const search = shell.shadow.getElementById('snap-vm-pr-search');
        search?.focus({ preventScroll: true });
        search?.setSelectionRange(el.selectionStart, el.selectionEnd);
      }
    },
  });

  function open(event) {
    const button = event.target.closest('[data-open-migration]');
    if (!button) return;
    try {
      refreshVersions();
      const page = { type: 'versionMigration', cachedThumbUrls: new Map(), applying: false };
      const mode = button.dataset.openMigration === 'character' ? 'character' : 'preset';
      resetSelection(state, page, mode, button.dataset.migrationSource);
      if (!page.source && !button.dataset.openMigration) resetSelection(state, page, 'character');
      shell.openSubpage(page);
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast?.(`打开版本升级迁移失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }

  for (const element of [shell.elHeader, shell.elFooter, shell.elBody]) {
    if (element?.addEventListener) element.addEventListener('click', open, { signal });
  }
  shell.elSubpage.addEventListener('change', event => {
    const page = shell.getSubpage();
    if (page?.type !== 'versionMigration') return;
    const input = event.target;
    if (page.applying) { renderVersionMigration(shell, state, page); return; }
    if (input.hasAttribute('data-vm-snapshot')) {
      if (input.checked) page.excluded.delete(input.dataset.vmSnapshot);
      else page.excluded.add(input.dataset.vmSnapshot);
    } else return;
    renderVersionMigration(shell, state, page);
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)')?.matches) {
      Array.from(shell.elSubBody.querySelectorAll('[data-vm-snapshot]'))
        .find(control => control.dataset.vmSnapshot === input.dataset.vmSnapshot)?.focus({ preventScroll: true });
    }
  }, { signal });

  const migrationGate = createActionGate();
  shell.elSubpage.addEventListener('click', async event => {
    try {
    const page = shell.getSubpage();
    if (page?.type !== 'versionMigration') return;
    if (!migrationGate.acquire(event)) return;
    const target = event.target;

    if (target.closest('#snap-vm-inspect-back')) {
      page.inspectSnapshotId = '';
      renderVersionMigration(shell, state, page);
      shell.elSubBody.scrollTop = page.inspectReturnTop || 0;
      page.inspectReturnTop = 0;
      return;
    }
    if (target.closest('#snap-vm-compare-btn')) {
      const view = preview(state, page);
      if (page.mode === 'character' && page.source && view.target) {
        await launchCharacterDiffModal(page, page.source, view.target);
      }
      return;
    }
    const diffSnapBtn = target.closest('[data-vm-diff-snapshot]');
    if (diffSnapBtn) {
      const sid = diffSnapBtn.dataset.vmDiffSnapshot;
      const view = preview(state, page, { inspectId: sid });
      if (page.mode === 'character') {
        if (page.source && view.target) await launchCharacterDiffModal(page, page.source, view.target);
        return;
      }
      const snap = view.affected.find(s => s.id === sid);
      if (snap && view.destinationPreset) {
        const model = buildPresetVersionDiffModel(
          view.sourcePreset,
          view.destinationPreset,
          snap,
          page.presetOverrides?.[snap.id] || null,
          { oldLabel: page.source, newLabel: view.target },
        );
        openVersionDiffModal(shell, model);
      }
      return;
    }
    const viewSnapBtn = target.closest('[data-vm-view-snap]');
    if (viewSnapBtn && typeof openSnapshotDetail === 'function') {
      openSnapshotDetail(viewSnapBtn.dataset.vmViewSnap);
      return;
    }
    const inspectBtn = target.closest('[data-vm-inspect-preset]');
    if (inspectBtn) {
      page.inspectReturnTop = shell.elSubBody.scrollTop;
      page.inspectSnapshotId = inspectBtn.dataset.vmInspectPreset;
      shell.elSubBody.scrollTop = 0;
      page.inspectFilter = 'all';
      page.inspectSearch = '';
      renderVersionMigration(shell, state, page);
      return;
    }
    const prFilterBtn = target.closest('[data-vm-pr-filter]');
    if (prFilterBtn) {
      page.inspectFilter = prFilterBtn.dataset.vmPrFilter || 'all';
      renderVersionMigration(shell, state, page);
      return;
    }
    const prFoldBtn = target.closest('[data-vm-prg-fold]');
    if (prFoldBtn) {
      const gid = prFoldBtn.dataset.vmPrgFold;
      page.inspectFoldMap = page.inspectFoldMap || {};
      page.inspectFoldMap[gid] = !(page.inspectFoldMap[gid] === true);
      renderVersionMigration(shell, state, page);
      return;
    }
    const prExpBtn = target.closest('[data-vm-pr-expand]');
    if (prExpBtn) {
      const pid = prExpBtn.dataset.vmPrExpand;
      if (!(page.inspectExpandedIds instanceof Set)) page.inspectExpandedIds = new Set();
      if (page.inspectExpandedIds.has(pid)) page.inspectExpandedIds.delete(pid);
      else page.inspectExpandedIds.add(pid);
      renderVersionMigration(shell, state, page);
      return;
    }
    const prToggleBtn = target.closest('[data-vm-pr-toggle]');
    if (prToggleBtn && page.inspectSnapshotId) {
      const pid = prToggleBtn.dataset.vmPrToggle;
      const nextOn = prToggleBtn.getAttribute('aria-checked') !== 'true';
      page.presetOverrides = page.presetOverrides || {};
      page.presetOverrides[page.inspectSnapshotId] = {
        ...(page.presetOverrides[page.inspectSnapshotId] || {}),
        [pid]: nextOn,
      };
      prToggleBtn.setAttribute('aria-checked', String(nextOn));
      prToggleBtn.closest('.snap-entry-row')?.classList.toggle('is-on', nextOn);
      const sheet = shell.elSubBody.querySelector('.snap-vm-inspector-sheet');
      const onFilter = sheet?.querySelector('[data-vm-pr-filter="on"]');
      const diffFilter = sheet?.querySelector('[data-vm-pr-filter="diff"]');
      const updateCount = (button, label, delta) => {
        if (!button || !delta) return;
        const count = Number(button.dataset.count) + delta;
        button.dataset.count = String(count);
        button.textContent = `${label} (${count})`;
      };
      updateCount(onFilter, '只看已开', nextOn ? 1 : -1);
      const rowBadge = prToggleBtn.closest('.snap-entry-row')?.querySelector('.snap-vm-row-badge');
      if (rowBadge && !rowBadge.classList.contains('is-added')) {
        const wasDifferent = rowBadge.classList.contains('is-diff');
        const original = prToggleBtn.dataset.originalOn;
        const differs = !!original && (original === 'true') !== nextOn;
        rowBadge.classList.toggle('is-diff', differs);
        rowBadge.classList.toggle('is-carried', !differs);
        rowBadge.textContent = differs ? '已微调' : '继承';
        updateCount(diffFilter, '仅差异', Number(differs) - Number(wasDifferent));
      }
      if (page.inspectFilter === 'diff' || page.inspectFilter === 'on') renderVersionMigration(shell, state, page);
      return;
    }
    const openSchemeBtn = target.closest('[data-vm-open-scheme-preset]');
    if (openSchemeBtn && typeof openSchemePreset === 'function') {
      openSchemePreset(openSchemeBtn.dataset.vmOpenSchemePreset);
      return;
    }

    if (target.closest('#snap-vm-source-btn') && glassSelector) {
      refreshVersions();
      const isChar = page.mode === 'character';
      if (isChar) {
        const liveIds = new Set(state.characters.map(c => c.id));
        const sources = migrationSources(state.store, 'character', state.characters);
        revokeMigrationThumbs(page);
        const seq = page.thumbSeq;
        const isCurrent = () => shell.getSubpage() === page && page.thumbSeq === seq;
        const map = new Map();
        const missingIds = Array.from(sources.keys()).filter(id => !liveIds.has(id));
        await runWithConcurrency(missingIds, 4, async id => {
          if (!isCurrent()) return;
          const blob = await loadMediaBlob(`char_thumb:${id}`).catch(err => {
            console.warn('[Chrono] 缩略图不可用', err);
            return null;
          });
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          if (isCurrent()) map.set(id, url);
          else URL.revokeObjectURL(url);
        });
        if (!isCurrent()) {
          map.forEach(url => URL.revokeObjectURL(url));
          return;
        }
        page.cachedThumbUrls = map;
      }
      glassSelector.open({
        title: isChar ? '选择旧版本角色卡' : '选择旧版本预设',
        items: buildVersionItems(state, page, { includeSources: true, cachedThumbUrls: page.cachedThumbUrls }),
        tags: isChar ? state.store.charTags : [],
        includeUngrouped: isChar,
        selectedId: page.source,
        showAvatar: isChar,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: isChar ? '搜索角色名、版本、标签或世界书…' : '搜索预设名称…',
        onSelect: item => {
          resetSelection(state, page, page.mode, item?.id || '');
          renderVersionMigration(shell, state, page);
        },
      });
      return;
    }

    if (target.closest('#snap-vm-target-btn') && glassSelector) {
      revokeMigrationThumbs(page);
      refreshVersions();
      const isChar = page.mode === 'character';
      glassSelector.open({
        title: isChar ? '选择新版本角色卡' : '选择新版本预设',
        items: buildVersionItems(state, page, { includeSources: false, excludeId: page.source }),
        tags: isChar ? state.store.charTags : [],
        includeUngrouped: isChar,
        selectedId: page.target,
        showAvatar: isChar,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: isChar ? '搜索角色名、版本、标签或世界书…' : '搜索预设名称…',
        onSelect: async item => {
          const nextTarget = item?.id || '';
          if (page.target === nextTarget) return;
          page.target = nextTarget;
          page.presetOverrides = {};
          page.inspectSnapshotId = '';
          page.loadingDiff = false;
          const revision = ++page.selectionRevision;
          page.result = '';
          page.lastReport = null;
          page.previewCatalog = null;
          renderVersionMigration(shell, state, page);
          if (isChar && page.target) {
            try {
              const cat = await Host.getCharacterCalibration(page.target);
              if (shell.getSubpage() === page && page.selectionRevision === revision && page.target === item.id) {
                page.previewCatalog = cat;
                renderVersionMigration(shell, state, page);
              }
            } catch (err) {
              if (shell.getSubpage() === page && page.selectionRevision === revision) shell.toast(formatUserError(err, '角色校准预览失败'), 'warning');
            }
          }
        },
      });
      return;
    }

    const tab = target.closest('[data-vm-mode]');
    if (tab) {
      if (tab.dataset.vmMode === page.mode || page.applying) return;
      revokeMigrationThumbs(page);
      resetSelection(state, page, tab.dataset.vmMode);
    } else if (target.closest('#snap-vm-undo') && state.store.migrationBackup && !page.applying) {
      const { restored, skipped } = undoMigration(state.store);
      persistStore(state.store);
      resetSelection(state, page, page.mode, page.source);
      page.result = `已撤销 ${restored} 份方案的迁移${skipped ? `，跳过 ${skipped} 项已变更或删除的引用` : ''}`;
      renderHome();
    } else if (target.closest('#snap-vm-apply') && !page.applying) {
      refreshVersions();
      const view = preview(state, page, { apply: true });
      if (view.ready) {
        const before = structuredClone(view.selected);
        const revision = page.selectionRevision;
        const startMode = page.mode;
        const startSource = page.source;
        const startTarget = view.target;
        const oldPrimaryWorldbook = view.oldPrimaryWorldbook || '';
        page.applying = true;
        renderVersionMigration(shell, state, page);
        try {
          let plan;
          let reportEntries = [];
          if (startMode === 'character') {
            const targetChar = getCharById(state, startTarget);
            const catalog = await Host.getCharacterCalibration(startTarget);
            if (page.selectionRevision !== revision || shell.getSubpage() !== page || page.mode !== startMode || page.source !== startSource || page.target !== startTarget) {
              return;
            }
            plan = planCharacterUpgrade(state.store, view.selected, startSource, targetChar, catalog, { oldPrimaryWorldbook });
            reportEntries = view.selected.map(snap => ({
              name: snap.name,
              summary: buildCharReportSummary(buildCharacterMigrationSummary(state.store, snap, startSource, targetChar, catalog, { oldPrimaryWorldbook })),
            }));
          } else {
            plan = { updated: view.selected.map(snap => view.upgrades.get(snap.id).updated) };
            reportEntries = view.selected.map(snap => ({
              name: snap.name,
              summary: buildPresetReportSummary(view.upgrades.get(snap.id)),
            }));
          }
          const migratedIds = view.selected.map(s => s.id);
          applyMigration(state.store, startMode, before, plan.updated, plan.bindings);
          persistStore(state.store);
          resetSelection(state, page, startMode, startTarget);
          page.result = `已更新 ${plan.updated.length} 份方案`;
          page.lastReport = { mode: startMode, snapshotIds: migratedIds, entries: reportEntries };
          renderHome();
        } catch (err) {
          console.error('[Chrono]', err);
          shell.toast?.(`迁移未执行：${formatUserError(err, '请稍后重试')}`, 'error');
        } finally {
          page.applying = false;
        }
      }
    } else return;
    renderVersionMigration(shell, state, page);
    } catch (err) {
      shell.toast?.(formatActionError('执行版本迁移操作', err), 'error');
    } finally { migrationGate.release(event); }
  }, { signal });
}
