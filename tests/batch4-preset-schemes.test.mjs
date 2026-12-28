import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildInlinePresetPickerListHtml,
  buildPresetFilteredBatchPatch,
  orderPresetPickerItems,
  positionPresetPickerOverlay,
  recordRecentPreset,
  togglePinnedPreset,
} from '../preset-picker.js';
import {
  collectSchemeGroups,
  deleteLocalSchemesBatch,
  deleteWorldbookCombosBatch,
  filterSchemesByGroup,
  filterSchemesByType,
  positionSchemeMoreMenu,
  renderSchemeFilterBarHtml,
  renderSchemeMetaHtml,
  setLocalSchemesGroup,
  setWorldbookCombosGroup,
} from '../local-entry-schemes-ui.js';
import {
  sanitizePresetSchemesMap,
  sanitizeWorldbookCombosList,
  sanitizeWorldbookSchemesMap,
} from '../local-entry-schemes.js';
import { PRESET_SCHEMES_POLISH_CSS } from '../styles/preset-schemes-polish.js';

test('Batch 4.1: preset picker orders live > pinned > recent > others, supports star toggle & portal min-width clamping', () => {
  const presets = ['Alpha', 'Beta', 'Gamma', 'Delta'];
  recordRecentPreset('Delta');
  togglePinnedPreset('Gamma');
  const { ordered, pinnedSet, recentSet } = orderPresetPickerItems(presets, { loaded: 'Beta' });
  assert.deepEqual(ordered, ['Beta', 'Gamma', 'Delta', 'Alpha']);
  assert.equal(pinnedSet.has('Gamma'), true);
  assert.equal(recentSet.has('Delta'), true);

  const html = buildInlinePresetPickerListHtml({ presets, loadedPresetName: 'Beta', viewPresetName: '', presetPickerQuery: '' });
  assert.match(html, /data-pr-favorite="Gamma"/);
  assert.match(html, /class="snap-preset-live-badge">当前使用<\/span>/);
  assert.match(html, /class="snap-preset-recent-badge">最近<\/span>/);

  // Cleanup toggle for test isolation
  togglePinnedPreset('Gamma');

  // Portal min-width & viewport clamp check
  const dropdown = { style: {} };
  const shell = {
    elOverlayRoot: {
      querySelector: sel => (sel === '#snap-pr-picker-dropdown' ? dropdown : null),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 500 }),
    },
    elToolbar: {
      querySelector: sel => (sel === '#snap-preset-picker-btn' ? { getBoundingClientRect: () => ({ left: 10, bottom: 56, width: 150 }) } : null),
    },
  };
  positionPresetPickerOverlay(shell);
  assert.equal(dropdown.style.width, '260px');
  assert.equal(dropdown.style.position, 'absolute');

  // Filtered batch toggle patch auto-enables disabled master group on turnOn
  const norm = {
    promptGroupMap: { p1: 'g1', p2: 'g1' },
    groupsById: { g1: { id: 'g1', enabled: false, managedByMembers: false } },
  };
  const nodes = [{
    type: 'group',
    items: [
      { id: 'p1', content: 'abc', enabled: false },
      { id: 'p2', content: 'def', enabled: true },
      { id: 'ph', marker: true, enabled: false },
    ],
  }];
  const res = buildPresetFilteredBatchPatch(norm, nodes, true);
  assert.equal(res.count, 1);
  assert.deepEqual(res.patch, { p1: true });
  assert.deepEqual(res.groupPatch, { g1: true });
});

test('Batch 4.2: preset role select uses Chinese labels while preserving internal values, and default system omits SYS badge', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /<option value="system" \$\{cur\.role === 'system' \? 'selected' : ''\}>系统<\/option>/);
  assert.match(tabsSrc, /<option value="user" \$\{cur\.role === 'user' \? 'selected' : ''\}>用户<\/option>/);
  assert.match(tabsSrc, /<option value="assistant" \$\{cur\.role === 'assistant' \? 'selected' : ''\}>AI助手<\/option>/);
  assert.doesNotMatch(tabsSrc, /'SYS'/);
  assert.match(tabsSrc, /p\.role === 'user' \? '用户' : p\.role === 'assistant' \? 'AI助手' : ''/);
  assert.match(tabsSrc, /data-pr-batch-filtered="on"/);
  assert.match(tabsSrc, /data-pr-batch-filtered="off"/);
});

test('Batch 4.3: entry schemes modal supports groups, batch delete/group, type filter, non-truncating timestamps, upward menu flip & renaming auto-clear', () => {
  const wbSan = sanitizeWorldbookSchemesMap({
    BookA: [{ id: 's1', name: '方案1', mode: 'full', group: '战斗', updatedAt: 1700000000000, entries: {} }],
  });
  assert.equal(wbSan.BookA[0].group, '战斗');
  const prSan = sanitizePresetSchemesMap({
    PreA: [{ id: 'p1', name: '预设方案', mode: 'partial', group: '日常', updatedAt: 1700000000000, prompts: {} }],
  });
  assert.equal(prSan.PreA[0].group, '日常');
  const cbSan = sanitizeWorldbookCombosList([
    { id: 'c1', name: '组合1', group: '常用', updatedAt: 1700000000000, globalBooks: [], charPrimary: '', charAdditional: [], books: {} },
  ]);
  assert.equal(cbSan[0].group, '常用');

  const list = [
    { id: '1', name: 'A', mode: 'full', group: '战斗' },
    { id: '2', name: 'B', mode: 'partial', group: '' },
    { id: '3', name: 'C', mode: 'full', group: '日常' },
  ];
  assert.equal(filterSchemesByType(list, 'all').length, 3);
  assert.equal(filterSchemesByType(list, 'full').length, 2);
  assert.equal(filterSchemesByType(list, 'partial').length, 1);
  assert.deepEqual(collectSchemeGroups(list), ['日常', '战斗']);
  assert.equal(filterSchemesByGroup(list, '__ungrouped__').length, 1);

  let map = { BookA: list };
  map = setLocalSchemesGroup(map, 'BookA', ['2'], '日常');
  assert.equal(map.BookA.find(x => x.id === '2').group, '日常');
  map = deleteLocalSchemesBatch(map, 'BookA', ['1', '3']);
  assert.deepEqual(map.BookA.map(x => x.id), ['2']);

  let combos = [{ id: 'c1', name: 'C1' }, { id: 'c2', name: 'C2' }];
  combos = setWorldbookCombosGroup(combos, ['c1'], '高频');
  assert.equal(combos[0].group, '高频');
  combos = deleteWorldbookCombosBatch(combos, ['c2']);
  assert.equal(combos.length, 1);

  const metaHtml = renderSchemeMetaHtml('已开 5/10', 1700000000000);
  assert.match(metaHtml, /class="snap-ls-item-summary">已开 5\/10<\/span><span class="snap-ls-item-time">/);

  const filterHtml = renderSchemeFilterBarHtml({
    typeFilter: 'all', allCount: 3, fullCount: 2, partialCount: 1, showTypeFilter: true,
    groups: ['日常'], batchMode: true, selectedCount: 2, totalVisible: 3, batchDelArmed: true,
  });
  assert.match(filterHtml, /data-seg-id="ls-type-filter"/);
  assert.match(filterHtml, /data-ls-type-filter="full"/);
  assert.match(filterHtml, /data-ls-type-filter="partial"/);
  assert.match(filterHtml, /确认删除 2 项/);

  // Short-window upward menu flip check
  const menu = { style: {}, getBoundingClientRect: () => ({ height: 150 }) };
  const detailsEl = {
    querySelector: sel => (sel === '.snap-more-menu' ? menu : null),
    getBoundingClientRect: () => ({ top: 260, bottom: 292 }),
  };
  const overlay = {
    querySelector: sel => (sel === '.snap-ls-scroll' ? { getBoundingClientRect: () => ({ top: 40, bottom: 320 }) } : null),
    getBoundingClientRect: () => ({ top: 10, bottom: 330 }),
  };
  positionSchemeMoreMenu(detailsEl, overlay);
  assert.equal(menu.style.top, 'auto');
  assert.equal(menu.style.bottom, 'calc(100% + 4px)');

  const modalSrc = readFileSync(new URL('../local-entry-schemes-modal.js', import.meta.url), 'utf8');
  assert.match(modalSrc, /positionSchemeMoreMenu\(ev\.target, overlay\)/);
  assert.match(modalSrc, /renamingId = '';/);
  assert.match(modalSrc, /is-tall/);
  assert.match(PRESET_SCHEMES_POLISH_CSS, /\.snap-ls-item-time[\s\S]*?flex-shrink:\s*0;[\s\S]*?white-space:\s*nowrap;[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
  assert.match(PRESET_SCHEMES_POLISH_CSS, /\.snap-local-schemes-sheet\.is-tall[\s\S]*?var\(--vh-visual/);
});
