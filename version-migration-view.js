import { Host, persistStore } from './api.js';
import { escapeHtml } from './core.js';
import { ICONS } from './drawer.js';
import { loadMediaBlob } from './skin.js';
import { renderGlassSelectTrigger } from './glass-selector.js';
import { buildCharacterSelectorItems, buildPresetSelectorItems } from './selector-model.js';
import { withPreservedScroll } from './scroll-preserve.js';
import {
  applyMigration,
  characterVersionLabels,
  countSourceReferences,
  migrationSnapshots,
  migrationSources,
  planCharacterUpgrade,
  planPresetUpgrade,
  undoMigration,
} from './version-migration.js';

function resetSelection(state, page, mode, source = '') {
  const sources = migrationSources(state.store, mode, state.characters);
  page.mode = mode;
  page.source = sources.has(source) ? source : (sources.keys().next().value || '');
  page.target = '';
  page.excluded = new Set();
  page.result = '';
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
  const upgrades = destinationPreset
    ? new Map(affected.map(snap => [snap.id, planPresetUpgrade(snap, sourcePreset, target, destinationPreset)]))
    : new Map();
  const defaultId = character ? state.store.bindings.characters[page.source] : '';
  const isInPlace = character && !!target && target === page.source;
  return {
    targets, target, affected, selected, upgrades, defaultId, isInPlace,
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

function describeTriggerItem(items, selectedId, placeholder, isInPlace = false) {
  const found = items.find(it => it.id === selectedId);
  if (!found) return { valueLabel: '', subtitle: '', avatarUrl: '', initial: '', badge: '', placeholder };
  return {
    valueLabel: found.name,
    subtitle: found.subtitle || found.disambig || '',
    avatarUrl: found.avatarUrl || '',
    initial: found.initial || '',
    badge: found.deleted ? '酒馆已删除' : (isInPlace ? '原地校准' : (found.versionLabel || '')),
    placeholder,
  };
}

export function renderVersionMigration(shell, state, page) {
  withPreservedScroll(shell.elSubpage, () => {
    renderVersionMigrationInner(shell, state, page);
  });
}

function renderVersionMigrationInner(shell, state, page) {
  const view = preview(state, page);
  const sourceItems = buildVersionItems(state, page, { includeSources: true, cachedThumbUrls: page.cachedThumbUrls });
  const targetItems = buildVersionItems(state, page, { includeSources: false, excludeId: page.source });
  const srcTrigger = describeTriggerItem(sourceItems, page.source, '选择旧版本');
  const dstTrigger = describeTriggerItem(targetItems, view.target, page.mode === 'character' ? '选择新版本或原地校准' : '选择新版本', view.isInPlace);
  const targetDefault = page.mode === 'character' && view.target && !view.isInPlace
    ? state.store.bindings.characters[view.target]
    : '';
  const replacesDefault = targetDefault && targetDefault !== view.defaultId
    && view.selected.some(snap => snap.id === view.defaultId);
  const result = page.result ? `<div class="snap-strip" role="status">${escapeHtml(page.result)}</div>` : '';
  shell.elSubHead.innerHTML = `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" aria-label="返回">${ICONS.back}</button>
    <div class="snap-sub-title">版本升级迁移</div>`;
  shell.elSubBody.innerHTML = `
    <div class="snap-seg" aria-label="迁移类型">
      ${[['preset', '预设换新版'], ['character', '角色卡换新版']].map(([mode, label]) =>
        `<button type="button" class="${page.mode === mode ? 'active' : ''}" aria-pressed="${page.mode === mode}" data-vm-mode="${mode}">${label}</button>`,
      ).join('')}
    </div>
    ${result}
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
      <p class="snap-note">${view.isInPlace ? '原地校准将重新匹配该角色卡的正则与主/附加世界书条目开关，保留默认绑定不变。' : '仅更新方案内的引用和绑定。酒馆原预设、原角色卡保持原状。'}</p>
      ${replacesDefault ? '<p class="snap-note">选中的旧默认方案将替换新版角色卡的现有默认关联。</p>' : ''}
      ${page.mode === 'preset' && view.target && !view.upgrades.size && view.affected.length
        ? '<p class="snap-note">暂时无法读取新版预设。</p>' : ''}
      <div class="snap-migration-list">
        ${view.affected.map(snap => {
          const match = view.upgrades.get(snap.id);
          const summary = match ? `沿用原开关 ${match.carried} 条 · 新增默认 ${match.added} 条`
            : snap.id === view.defaultId ? (view.isInPlace ? '原地校准默认方案' : '旧版角色的默认方案') : '';
          return `<label class="snap-check-item" title="${escapeHtml(snap.name)}">
            <input type="checkbox" data-vm-snapshot="${escapeHtml(snap.id)}" ${page.excluded.has(snap.id) ? '' : 'checked'} />
            <span><strong>${escapeHtml(snap.name)}</strong>${summary ? `<small>${summary}</small>` : ''}</span>
          </label>`;
        }).join('') || '<p class="snap-note">没有可迁移的方案</p>'}
      </div>
    </section>
    <section class="snap-card snap-migration-step">
      <h3>3. 安全执行</h3>
      <p class="snap-note">更新前自动保存「迁移前方案备份」。</p>
    </section>`;
  shell.elSubFoot.innerHTML = `
    ${state.store.migrationBackup ? '<button type="button" class="snap-btn" id="snap-vm-undo">一键撤销本次迁移</button>' : ''}
    <button type="button" class="snap-btn primary" id="snap-vm-apply" ${view.ready ? '' : 'disabled'}>${page.applying ? '正在校准…' : (view.isInPlace ? `原地校准 ${view.selected.length} 份方案` : `更新这 ${view.selected.length} 份方案`)}</button>`;
}

export function bindVersionMigrationEvents(shell, state, { renderHome, glassSelector, signal }) {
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
        title: isChar ? '选择新版本角色卡（含原地校准）' : '选择新版本预设',
        items: buildVersionItems(state, page, { includeSources: false, excludeId: page.source }),
        tags: isChar ? state.store.charTags : [],
        includeUngrouped: isChar,
        selectedId: page.target,
        showAvatar: isChar,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: isChar ? '搜索角色名、版本、标签或世界书…' : '搜索预设名称…',
        onSelect: item => {
          page.target = item?.id || '';
          page.result = '';
          renderVersionMigration(shell, state, page);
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
          if (startMode === 'character') {
            const targetChar = state.characters.find(char => char.id === startTarget);
            const catalog = await Host.getCharacterCalibration(startTarget);
            if (shell.getSubpage() !== page || page.mode !== startMode || page.source !== startSource || page.target !== startTarget) {
              return;
            }
            plan = planCharacterUpgrade(state.store, view.selected, startSource, targetChar, catalog);
          } else {
            plan = { updated: view.selected.map(snap => view.upgrades.get(snap.id).updated) };
          }
          applyMigration(state.store, startMode, view.selected, plan.updated, plan.bindings);
          persistStore(state.store);
          resetSelection(state, page, startMode, startTarget);
          page.result = view.isInPlace ? `已原地校准 ${plan.updated.length} 份方案` : `已更新 ${plan.updated.length} 份方案`;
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
