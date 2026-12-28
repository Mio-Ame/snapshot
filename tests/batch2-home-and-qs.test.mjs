import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  HISTORY_BACKUP_FALLBACK_LABEL,
  armHistoryButtonAction,
  collectReasoningPickerItems,
  computeSnapshotLiveDiffKinds,
  normalizeHistoryLabel,
  resolveHistoryTitle,
  resolveSnapshotSortDefault,
} from '../home-batch2-helpers.js';
import { sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { BATCH2_HOME_POLISH_STYLES } from '../styles/batch2-home-polish.js';

test('Batch 2 (#46): new users default to createdAt, legacy stores preserve updatedAt, explicit sorts stay untouched', () => {
  assert.equal(resolveSnapshotSortDefault({}), 'createdAt');
  assert.equal(sanitizeStore({}).settings.snapshotSort, 'createdAt');
  assert.equal(extractLightSettings({}).settings.snapshotSort, 'createdAt');

  const legacyStore = { snapshots: [{ id: 's1', name: '旧方案' }], settings: {} };
  assert.equal(resolveSnapshotSortDefault(legacyStore), 'updatedAt');
  assert.equal(sanitizeStore(legacyStore).settings.snapshotSort, 'updatedAt');

  const explicitStore = { snapshots: [{ id: 's1', name: '旧方案' }], settings: { snapshotSort: 'name' } };
  assert.equal(resolveSnapshotSortDefault(explicitStore), 'name');
  assert.equal(sanitizeStore(explicitStore).settings.snapshotSort, 'name');
});

test('Batch 2 (Screenshot 2): collectReasoningPickerItems merges host, select, power_user & draft fallback without silent failure', () => {
  const fromHost = collectReasoningPickerItems(
    [{ name: 'DeepSeek R1', prefix: '<think>', suffix: '</think>', isLive: true }],
    { currentReasoning: 'DeepSeek R1' },
  );
  assert.equal(fromHost.isEmpty, false);
  assert.equal(fromHost.usedFallback, false);
  assert.equal(fromHost.items[0].id, 'DeepSeek R1');

  const fromSelectAndPu = collectReasoningPickerItems([], {
    powerUserReasoning: { name: 'Claude Thinking', prefix: '<t>', suffix: '</t>' },
    selectEl: { value: 'Claude Thinking', options: [{ value: '' }, { value: 'Gemini Thought' }] },
  });
  assert.equal(fromSelectAndPu.hostCount, 2);
  assert.ok(fromSelectAndPu.items.some(i => i.id === 'Claude Thinking'));
  assert.ok(fromSelectAndPu.items.some(i => i.id === 'Gemini Thought'));

  const fallbackOnly = collectReasoningPickerItems([], { currentReasoning: 'CustomReasoning' });
  assert.equal(fallbackOnly.usedFallback, true);
  assert.equal(fallbackOnly.items[0].id, 'CustomReasoning');

  const empty = collectReasoningPickerItems([], {});
  assert.equal(empty.isEmpty, true);
});

test('Batch 2 (Upgrade 6): computeSnapshotLiveDiffKinds highlights only dimensions differing from live state', () => {
  const snap = {
    scope: { preset: true, persona: true, worldbooks: true, theme: true, reasoning: true },
    preset: { name: 'Preset B' },
    persona: { id: 'p1.png', name: '阿晴' },
    worldbooks: { global: ['书A', '书B'], charPrimary: '角色书1' },
    theme: '月白',
    reasoning: 'DeepSeek R1',
  };
  const state = {
    loadedPresetName: 'Preset A',
    personas: [{ id: 'p1.png', name: '阿晴', isCurrent: true }],
    globalWorldbooks: ['书A'],
    charWorldbooks: { primary: '角色书1' },
    liveTheme: '月白',
    liveReasoning: 'Claude Thinking',
  };
  const diffs = computeSnapshotLiveDiffKinds(snap, state);
  assert.equal(diffs.has('preset'), true);
  assert.equal(diffs.has('worldbook'), true);
  assert.equal(diffs.has('reasoning'), true);
  assert.equal(diffs.has('persona'), false);
  assert.equal(diffs.has('theme'), false);
});

test('Batch 2 (#6): history copy normalization, title priority & two-step armed delete/clear confirmation', () => {
  assert.equal(normalizeHistoryLabel('历史跳转前'), HISTORY_BACKUP_FALLBACK_LABEL);
  assert.equal(normalizeHistoryLabel('操作前状态'), HISTORY_BACKUP_FALLBACK_LABEL);
  assert.equal(normalizeHistoryLabel('应用方案前'), '应用方案前');

  assert.equal(resolveHistoryTitle({ fromSnapshotName: '晚安方案', state: { presetName: 'P1' } }), '晚安方案');
  assert.equal(resolveHistoryTitle({ state: { presetName: 'P1' } }), 'P1');
  assert.equal(resolveHistoryTitle({ state: {} }), HISTORY_BACKUP_FALLBACK_LABEL);

  const armed = new Set();
  const mockShell = {
    isConfirmArmed: k => armed.has(k),
    armConfirm: k => armed.add(k),
    clearConfirm: k => armed.delete(k),
  };
  const makeBtn = attrs => ({
    dataset: attrs.dataset || {},
    textContent: attrs.text || '',
    classList: { _s: new Set(), add(...xs) { xs.forEach(x => this._s.add(x)); } },
    hasAttribute: a => !!attrs[a],
  });

  const delBtn = makeBtn({ 'data-history-delete': true, dataset: { historyDelete: 'h1' }, text: '删除' });
  assert.equal(armHistoryButtonAction(mockShell, delBtn), false);
  assert.equal(delBtn.textContent, '再点确认删除');
  assert.ok(delBtn.classList._s.has('is-armed'));
  assert.equal(armHistoryButtonAction(mockShell, delBtn), true);
  assert.equal(armed.has('history-del:h1'), false);
});

test('Batch 2 (#7, Screenshot 1, #6, #40/#42/#43): source wiring & CSS contracts', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const wfSrc = readFileSync(new URL('../snapshot-workflow.js', import.meta.url), 'utf8');
  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  const tlSrc = readFileSync(new URL('../timelines.js', import.meta.url), 'utf8');

  assert.doesNotMatch(tabsSrc, /当前匹配方案/);
  assert.match(tabsSrc, /snap-home-seg-bar is-with-save/);
  assert.match(tabsSrc, /is-diff/);
  assert.match(subSrc, /增减项目/);
  assert.match(subSrc, /snap-vs-diff-cue/);
  assert.match(wfSrc, /duration:\s*5000/);
  assert.match(wfSrc, /onUndo:/);
  assert.doesNotMatch(apiSrc, /'历史跳转前'/);
  assert.doesNotMatch(tlSrc, /'操作前状态'/);
  assert.match(qsSrc, /data-qs-action="close"/);
  assert.match(qsSrc, /data-qs-action="undo-latest"/);
  assert.match(qsSrc, /snap-qs-history-icon-btn/);
  assert.match(BATCH2_HOME_POLISH_STYLES, /\.snap-qs-resize\.is-se::after\s*\{[^}]*display:\s*none\s*!important;/);
  assert.match(BATCH2_HOME_POLISH_STYLES, /\.snap-history-actions \.snap-btn\.danger:not\(\.is-armed\):not\(\.armed\)/);
});
