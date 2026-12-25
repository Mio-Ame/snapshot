import { Host, persistStore } from './api.js';
import { buildPresetRenderNodes, escapeHtml, formatTimeShort, normalizeText } from './core.js';
import { ICONS } from './drawer.js';
import { loadMediaBlob } from './skin.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { buildCharacterSelectorItems, buildPresetSelectorItems } from './selector-model.js';
import { withPreservedScroll } from './scroll-preserve.js';
import { bindImeSearchRoot } from './ime-search.js';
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

const CHAR_MIGRATION_HINT = '适用于导入独立新版角色卡（或删旧导新）。若在酒馆原地覆盖了同名原文件，方案会自动读取新卡无需迁移；仅当卡内世界书/正则有增删时，可选同一张卡同步清理旧条目。';

function resetSelection(state, page, mode, source = '') {
  const sources = migrationSources(state.store, mode, state.characters);
  page.mode = mode;
  page.source = sources.has(source) ? source : (sources.keys().next().value || '');
  page.target = '';
  page.excluded = new Set();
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

function preview(state, page) {
  const character = page.mode === 'character';
  const targets = character
    ? characterVersionLabels(state.characters)
    : new Map(state.presets.map(name => [name, name]));
  if (!character) targets.delete(page.source);
  const affected = migrationSnapshots(state.store, page.mode, page.source);
  const selected = affected.filter(snap => !page.excluded.has(snap.id));
  const target = targets.has(page.target) ? page.target : '';
  const destinationPreset = !character && target ? Host.getPresetByNameNormalized(target, { disk: true }) : null;
  const sourcePreset = destinationPreset && state.presets.includes(page.source)
    ? Host.getPresetByNameNormalized(page.source, { disk: true })
    : null;
  const overridesMap = page.presetOverrides || {};
  const upgrades = destinationPreset
    ? new Map(affected.map(snap => [
        snap.id,
        planPresetUpgrade(snap, sourcePreset, target, destinationPreset, overridesMap[snap.id] || null),
      ]))
    : new Map();
  const targetChar = character && target ? state.characters.find(c => c.id === target) : null;
  const charSummaries = character && targetChar
    ? new Map(affected.map(snap => [
        snap.id,
        buildCharacterMigrationSummary(state.store, snap, page.source, targetChar, page.previewCatalog),
      ]))
    : new Map();
  const defaultId = character ? state.store.bindings.characters[page.source] : '';
  const isInPlace = character && !!target && target === page.source;
  return {
    targets, target, targetChar, destinationPreset, affected, selected, upgrades, charSummaries, defaultId, isInPlace,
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

function renderEntryListSnippet(entries, { showAll = false, emptyText = '无', suffix = '' } = {}) {
  if (!Array.isArray(entries) || !entries.length) return `<span class="snap-vm-diff-names">${escapeHtml(emptyText)}</span>`;
  const names = entries.map(e => (typeof e === 'string' ? e : (e.name || e.id || '未命名条目')));
  const visible = showAll ? names : names.slice(0, 6);
  const rest = names.length - visible.length;
  return `<span class="snap-vm-diff-names">${escapeHtml(visible.join('、'))}${rest > 0 ? ` 等共 ${names.length} 条` : ''}${suffix ? `（${escapeHtml(suffix)}）` : ''}</span>`;
}

function renderPresetDiffDetailsHtml(match, snapId, showAllAdded = false) {
  if (!match?.details) return '';
  const { matched = [], added = [], removed = [] } = match.details;
  return `
    <div class="snap-vm-report">
      <div class="snap-vm-diff-group">
        <div class="snap-vm-diff-title">① 已匹配并继承原开关（${matched.length} 条）</div>
        ${renderEntryListSnippet(matched, { emptyText: '无匹配继承条目' })}
      </div>
      <div class="snap-vm-diff-group">
        <div class="snap-vm-diff-title">② 新版新增条目（${added.length} 条 · 按新版默认状态）</div>
        ${renderEntryListSnippet(added, { showAll: showAllAdded, emptyText: '无新增条目' })}
        ${added.length > 6 ? `<button type="button" class="snap-link-btn" style="align-self:flex-start;font-size:11.5px;" data-vm-expand-added="${escapeHtml(snapId)}">${showAllAdded ? '收起多余条目' : `展开全部 ${added.length} 条`}</button>` : ''}
      </div>
      <div class="snap-vm-diff-group">
        <div class="snap-vm-diff-title">③ 旧版已移除或未匹配（${removed.length} 条）</div>
        ${renderEntryListSnippet(removed, { showAll: true, emptyText: '无移除条目' })}
      </div>
    </div>
  `;
}

function renderCharDiffDetailsHtml(summary) {
  if (!summary) return '';
  return `
    <div class="snap-vm-report">
      <div class="snap-vm-diff-group">
        <div class="snap-vm-diff-title">角色引用变更</div>
        <span class="snap-vm-diff-names">${escapeHtml(summary.fromName)} → ${escapeHtml(summary.toName)} · 受影响绑定 ${summary.affectedBindings} 项</span>
      </div>
      ${(summary.primaryBookFrom || summary.primaryBookTo) ? `
        <div class="snap-vm-diff-group">
          <div class="snap-vm-diff-title">关联主世界书</div>
          <span class="snap-vm-diff-names">${escapeHtml(summary.primaryBookFrom || '无')} → ${escapeHtml(summary.primaryBookTo || '无')}</span>
        </div>
      ` : ''}
      <div class="snap-vm-diff-group">
        <div class="snap-vm-diff-title">角色正则明细（继承 ${summary.regexDiff.carried.length} · 新增 ${summary.regexDiff.added.length} · 移除 ${summary.regexDiff.removed.length}）</div>
        ${summary.regexDiff.carried.length ? renderEntryListSnippet(summary.regexDiff.carried, { suffix: '继承' }) : ''}
        ${summary.regexDiff.added.length ? renderEntryListSnippet(summary.regexDiff.added, { suffix: '新增' }) : ''}
        ${summary.regexDiff.removed.length ? renderEntryListSnippet(summary.regexDiff.removed, { showAll: true, suffix: '已移除' }) : ''}
        ${(!summary.regexDiff.carried.length && !summary.regexDiff.added.length && !summary.regexDiff.removed.length) ? '<span class="snap-vm-diff-names">无正则变更</span>' : ''}
      </div>
    </div>
  `;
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
  const nodes = buildPresetRenderNodes({ ...view.destinationPreset, prompts: filteredPrompts }, { foldState: foldMap });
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
          <button type="button" class="snap-switch" role="switch" aria-checked="${!!p.enabled}" data-vm-pr-toggle="${pid}" aria-label="切换 ${escapeHtml(p.name || p.id)}"></button>
        </div>
        ${isExp ? `<div class="snap-inline-panel"><pre class="snap-pre snap-vs-pr-content">${escapeHtml(p.content || '（空内容）')}</pre></div>` : ''}
      </div>
    `;
  };

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-vm-inspect-back" aria-label="返回迁移预览">${ICONS.back}</button>
    <div class="snap-sub-title">预览新版预设 · ${escapeHtml(snap.name)}</div>`;
  shell.elSubBody.innerHTML = `
    <div class="snap-vm-inspector-sheet">
      <div class="snap-card" style="gap:8px;">
        <div class="snap-input-wrap">
          ${ICONS.search}
          <input type="text" id="snap-vm-pr-search" spellcheck="false" placeholder="搜索新版预设条目名或正文…" value="${escapeHtml(page.inspectSearch || '')}" />
        </div>
        <div class="snap-chip-strip">
          <button type="button" class="snap-chip ${filterMode === 'all' ? 'active' : ''}" data-vm-pr-filter="all">全部 (${prompts.length})</button>
          <button type="button" class="snap-chip ${filterMode === 'diff' ? 'active' : ''}" data-vm-pr-filter="diff">仅差异 (${diffCount})</button>
          <button type="button" class="snap-chip ${filterMode === 'added' ? 'active' : ''}" data-vm-pr-filter="added">仅新版 (${addedIds.size})</button>
          <button type="button" class="snap-chip ${filterMode === 'removed' ? 'active' : ''}" data-vm-pr-filter="removed">已移除 (${removedList.length})</button>
          <button type="button" class="snap-chip ${filterMode === 'on' ? 'active' : ''}" data-vm-pr-filter="on">只看已开 (${onCount})</button>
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
                  <div class="snap-group-items">${node.items.map(it => renderPromptRow(it, true)).join('')}</div>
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
          <div class="snap-vm-diff-names">${escapeHtml(visibleRemoved.map(r => r.name || r.id).join('、'))}</div>
        </div>
      ` : (filterMode === 'removed' ? '<div class="snap-empty">无已移除条目</div>' : '')}
    </div>
  `;
  shell.elSubFoot.innerHTML = `<button type="button" class="snap-btn primary" id="snap-vm-inspect-back">保存微调并返回</button>`;
  return true;
}

export function renderVersionMigration(shell, state, page) {
  const view = preview(state, page);
  if (page.inspectSnapshotId && page.mode === 'preset') {
    shell.elSubBody.scrollTop = 0;
    if (renderFullPresetInspector(shell, state, page, view)) return;
  }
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
  const expandAllAdded = page.expandAllAdded instanceof Set ? page.expandAllAdded : new Set();

  const report = page.lastReport;
  const resultHtml = page.result ? `
    <div class="snap-card" role="status" style="gap:8px;">
      <div class="snap-row" style="justify-content:space-between;">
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
                ${ent.html}
              </div>
            `).join('')}
          </div>
        </details>
      ` : ''}
    </div>
  ` : '';

  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button>
    <div class="snap-sub-title">版本升级迁移</div>`;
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
    </section>
    <section class="snap-card snap-migration-step">
      <h3>2. 影响预览 <span class="snap-badge">${view.selected.length}/${view.affected.length}</span></h3>
      <p class="snap-note">${view.isInPlace ? '同步重新匹配该角色卡的正则与主/附加世界书条目开关，保留默认绑定不变。' : '仅更新方案内的引用和绑定。酒馆原预设、原角色卡保持原状。'}</p>
      ${replacesDefault ? '<p class="snap-note">选中的旧默认方案将替换新版角色卡的现有默认关联。</p>' : ''}
      ${page.mode === 'preset' && view.target && !view.upgrades.size && view.affected.length
        ? '<p class="snap-note">暂时无法读取新版预设。</p>' : ''}
      <div class="snap-migration-list">
        ${view.affected.map(snap => {
          const match = view.upgrades.get(snap.id);
          const charSum = view.charSummaries.get(snap.id);
          const sid = escapeHtml(snap.id);
          const summary = match
            ? `继承 ${match.carried} · 新增 ${match.added} · 移除 ${match.removed}`
            : snap.id === view.defaultId ? (view.isInPlace ? '同步清理默认方案' : '旧版角色的默认方案') : '';
          const metaLine = [snap.group ? `分组：${snap.group}` : '', formatTimeShort(snap.updatedAt)].filter(Boolean).join(' · ');
          return `
            <div class="snap-vm-item-card">
              <div class="snap-vm-item-head">
                <label class="snap-check-item snap-vm-item-check" title="${escapeHtml(snap.name)}">
                  <input type="checkbox" data-vm-snapshot="${sid}" ${page.excluded.has(snap.id) ? '' : 'checked'} />
                  <span class="snap-badge accent snap-vm-scheme-badge">方案</span>
                  <span class="snap-vm-item-title">${escapeHtml(snap.name)}</span>
                </label>
                ${match ? `<button type="button" class="snap-btn compact soft snap-vm-inspect-btn" data-vm-inspect-preset="${sid}">查看整体新版预设</button>` : ''}
              </div>
              <div class="snap-vm-item-meta">${escapeHtml(metaLine)}${summary ? ` · ${escapeHtml(summary)}` : ''}</div>
              ${match ? `
                <details class="snap-details snap-vm-diff-details">
                  <summary><span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span><span>展开变动明细</span></summary>
                  ${renderPresetDiffDetailsHtml(match, snap.id, expandAllAdded.has(snap.id))}
                </details>
              ` : ''}
              ${charSum ? `
                <details class="snap-details snap-vm-diff-details">
                  <summary><span class="snap-details-chev" aria-hidden="true">${ICONS.chevron}</span><span>展开变动明细</span></summary>
                  ${renderCharDiffDetailsHtml(charSum)}
                </details>
              ` : ''}
            </div>
          `;
        }).join('') || '<p class="snap-note">没有可迁移的方案</p>'}
      </div>
    </section>
    <section class="snap-card snap-migration-step">
      <h3>3. 安全执行</h3>
      <p class="snap-note">更新前自动保存「迁移前方案备份」。</p>
    </section>`;
  shell.elSubFoot.innerHTML = `
    ${state.store.migrationBackup ? '<button type="button" class="snap-btn" id="snap-vm-undo">一键撤销本次迁移</button>' : ''}
    <button type="button" class="snap-btn primary" id="snap-vm-apply" ${view.ready ? '' : 'disabled'}>${page.applying ? '正在迁移…' : `更新这 ${view.selected.length} 份方案`}</button>`;
}

export function bindVersionMigrationEvents(shell, state, { renderHome, glassSelector, openSchemePreset, signal }) {
  function refreshVersions() {
    state.presets = Host.listPresets();
    state.characters = Host.listAllCharacters();
  }

  function revokeThumbs(page) {
    if (page?.cachedThumbUrls instanceof Map) {
      for (const url of page.cachedThumbUrls.values()) {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
      page.cachedThumbUrls.clear();
    }
  }

  bindImeSearchRoot(shell.elSubpage, {
    debounceMs: 120,
    signal,
    matchInput: el => el?.id === 'snap-vm-pr-search',
    onFilter: (_el, val) => {
      const page = shell.getSubpage();
      if (page?.type !== 'versionMigration' || !page.inspectSnapshotId) return;
      page.inspectSearch = val;
      renderVersionMigration(shell, state, page);
    },
  });

  function open(event) {
    const button = event.target.closest('[data-open-migration]');
    if (!button) return;
    refreshVersions();
    const page = { type: 'versionMigration', cachedThumbUrls: new Map(), applying: false };
    const mode = button.dataset.openMigration === 'character' ? 'character' : 'preset';
    resetSelection(state, page, mode, button.dataset.migrationSource);
    if (!page.source && !button.dataset.openMigration) resetSelection(state, page, 'character');
    shell.openSubpage(page);
  }

  for (const element of [shell.elHeader, shell.elFooter, shell.elBody]) {
    if (element?.addEventListener) element.addEventListener('click', open, { signal });
  }
  shell.elSubpage.addEventListener('change', event => {
    const page = shell.getSubpage();
    if (page?.type !== 'versionMigration') return;
    const input = event.target;
    if (input.hasAttribute('data-vm-snapshot')) {
      if (input.checked) page.excluded.delete(input.dataset.vmSnapshot);
      else page.excluded.add(input.dataset.vmSnapshot);
    } else return;
    renderVersionMigration(shell, state, page);
    Array.from(shell.elSubBody.querySelectorAll('[data-vm-snapshot]'))
      .find(control => control.dataset.vmSnapshot === input.dataset.vmSnapshot)?.focus({ preventScroll: true });
  }, { signal });

  shell.elSubpage.addEventListener('click', async event => {
    const page = shell.getSubpage();
    if (page?.type !== 'versionMigration') return;
    const target = event.target;

    if (target.closest('#snap-vm-inspect-back')) {
      page.inspectSnapshotId = '';
      renderVersionMigration(shell, state, page);
      return;
    }
    const inspectBtn = target.closest('[data-vm-inspect-preset]');
    if (inspectBtn) {
      page.inspectSnapshotId = inspectBtn.dataset.vmInspectPreset;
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
      renderVersionMigration(shell, state, page);
      return;
    }
    const expandAddedBtn = target.closest('[data-vm-expand-added]');
    if (expandAddedBtn) {
      const sid = expandAddedBtn.dataset.vmExpandAdded;
      if (!(page.expandAllAdded instanceof Set)) page.expandAllAdded = new Set();
      if (page.expandAllAdded.has(sid)) page.expandAllAdded.delete(sid);
      else page.expandAllAdded.add(sid);
      renderVersionMigration(shell, state, page);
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
        revokeThumbs(page);
        const map = new Map();
        for (const id of sources.keys()) {
          if (liveIds.has(id)) continue;
          const blob = await loadMediaBlob(`char_thumb:${id}`).catch(() => null);
          if (blob) map.set(id, URL.createObjectURL(blob));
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
          page.target = item?.id || '';
          page.result = '';
          page.lastReport = null;
          page.previewCatalog = null;
          renderVersionMigration(shell, state, page);
          if (isChar && page.target) {
            try {
              const cat = await Host.getCharacterCalibration(page.target);
              if (shell.getSubpage() === page && page.target === item.id) {
                page.previewCatalog = cat;
                renderVersionMigration(shell, state, page);
              }
            } catch (_) {}
          }
        },
      });
      return;
    }

    const tab = target.closest('[data-vm-mode]');
    if (tab) {
      if (tab.dataset.vmMode === page.mode || page.applying) return;
      revokeThumbs(page);
      resetSelection(state, page, tab.dataset.vmMode);
    } else if (target.closest('#snap-vm-undo') && state.store.migrationBackup && !page.applying) {
      const { restored, skipped } = undoMigration(state.store);
      persistStore(state.store);
      resetSelection(state, page, page.mode, page.source);
      page.result = `已撤销 ${restored} 份方案的迁移${skipped ? `，跳过 ${skipped} 项已变更或删除的引用` : ''}`;
      renderHome();
    } else if (target.closest('#snap-vm-apply') && !page.applying) {
      refreshVersions();
      const view = preview(state, page);
      if (view.ready) {
        const startMode = page.mode;
        const startSource = page.source;
        const startTarget = view.target;
        page.applying = true;
        renderVersionMigration(shell, state, page);
        try {
          let plan;
          let reportEntries = [];
          if (startMode === 'character') {
            const targetChar = state.characters.find(char => char.id === startTarget);
            const catalog = await Host.getCharacterCalibration(startTarget);
            if (shell.getSubpage() !== page || page.mode !== startMode || page.source !== startSource || page.target !== startTarget) {
              return;
            }
            plan = planCharacterUpgrade(state.store, view.selected, startSource, targetChar, catalog);
            reportEntries = view.selected.map(snap => ({
              name: snap.name,
              html: renderCharDiffDetailsHtml(buildCharacterMigrationSummary(state.store, snap, startSource, targetChar, catalog)),
            }));
          } else {
            plan = { updated: view.selected.map(snap => view.upgrades.get(snap.id).updated) };
            reportEntries = view.selected.map(snap => ({
              name: snap.name,
              html: renderPresetDiffDetailsHtml(view.upgrades.get(snap.id), snap.id, true),
            }));
          }
          const migratedIds = view.selected.map(s => s.id);
          applyMigration(state.store, startMode, view.selected, plan.updated, plan.bindings);
          persistStore(state.store);
          resetSelection(state, page, startMode, startTarget);
          page.result = `已更新 ${plan.updated.length} 份方案`;
          page.lastReport = { mode: startMode, snapshotIds: migratedIds, entries: reportEntries };
          renderHome();
        } catch (err) {
          shell.toast?.(`迁移未执行：${err?.message || err}`, 'error');
        } finally {
          page.applying = false;
        }
      }
    } else return;
    renderVersionMigration(shell, state, page);
  }, { signal });
}
