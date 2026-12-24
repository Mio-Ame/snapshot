import test from 'node:test';
import assert from 'node:assert/strict';

import { createEmptyStore } from '../core.js';
import { getDashboardRows, renderDashboard } from '../dashboard.js';
import { groupRegexScripts, isRegexScriptInGroup } from '../regex-group-model.js';
import { togglePersonaCardSelection } from '../persona-card-selection.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';
import { renderUserTab } from '../card-tabs.js';

test('dashboard summarizes effective status and deduplicates mounted worldbooks', () => {
  const rows = getDashboardRows({
    charInfo: { name: 'Current Char' },
    currentPersona: { name: 'Current User', lorebook: 'Persona Book' },
    globalWorldbooks: ['Global Book', 'Persona Book'],
    charWorldbooks: { primary: 'Char Book', additional: ['Extra Book'] },
    chatWorldbook: 'Chat Book',
    loadedPresetName: 'Current Preset',
    livePresetNorm: { prompts: [{ enabled: true }, { enabled: false }, { enabled: true }] },
    dashboardRegexCount: 4,
  });
  assert.deepEqual(rows.map(row => row.id), ['char', 'user', 'worldbook', 'preset', 'regex']);
  assert.equal(rows[2].value, '5 本');
  assert.equal(rows[3].detail, '已启用 2 个条目');
  assert.equal(rows[4].value, '4 个已启用');
  assert.equal((renderDashboard({}).match(/data-dashboard-tab=/g) || []).length, 5);
});

test('regex grouping maps scripts and keeps unassigned scripts together', () => {
  const scripts = [
    { id: 'a', enabled: true },
    { id: 'b', enabled: false },
    { id: 'c', enabled: true },
  ];
  const definition = {
    groups: [{ id: 'g1', name: '双语' }],
    scripts: { a: { groupId: 'g1' }, b: { groupId: 'missing' } },
  };
  const groups = groupRegexScripts(scripts, definition);
  assert.deepEqual(groups.map(group => [group.id, group.scripts.map(script => script.id)]), [
    ['g1', ['a']],
    ['__ungrouped__', ['b', 'c']],
  ]);
  assert.equal(isRegexScriptInGroup(scripts[1], definition, '__ungrouped__'), true);
  assert.equal(isRegexScriptInGroup(scripts[2], definition, '__ungrouped__'), true);
  assert.equal(isRegexScriptInGroup(scripts[0], definition, 'g1'), true);
  assert.equal(groupRegexScripts(scripts, null), null);
});

test('clicking the expanded User card toggles its preview closed', () => {
  assert.equal(togglePersonaCardSelection('u1', 'u1'), '');
  assert.equal(togglePersonaCardSelection('u1', 'u2'), 'u2');
  assert.equal(togglePersonaCardSelection('', 'u2'), 'u2');
});

test('User lock is an accessible direct button with the required protection meaning', () => {
  const store = createEmptyStore();
  store.personaMeta.u1 = { locked: true };
  const shell = {
    elFooter: {},
    elToolbar: {},
    elBody: {},
    isConfirmArmed: () => false,
  };
  const state = {
    store,
    currentPersona: null,
    personas: [{ avatar_id: 'u1', name: 'Locked User', description: 'A short description', lorebook: '' }],
    selectedPersonaId: 'u1',
    userView: 'main',
    userTagFilter: '',
    userSearch: '',
    userCreatingTag: false,
    userInlineEditor: '',
    expandedPvIds: new Set(),
    lastPersonaSwitchUndo: null,
    lastPersonaMergeUndo: null,
  };
  renderUserTab(shell, state);
  assert.match(shell.elBody.innerHTML, /<button[^>]+data-p-lock="u1"/);
  assert.match(shell.elBody.innerHTML, /已锁定：防误删与防覆盖保护（仍可正常切换使用）/);
});

test('desktop layout sets 440px width, readable type and independent worldbook scroll', () => {
  assert.match(DRAWER_DESKTOP_STYLE, /width: 440px/);
  assert.match(DRAWER_DESKTOP_STYLE, /font-size: 17px/);
  assert.match(DRAWER_DESKTOP_STYLE, /font-size: 14\.5px/);
  assert.match(DRAWER_DESKTOP_STYLE, /font-size: 12\.5px/);
  assert.match(DRAWER_DESKTOP_STYLE, /snap-bp-list \{ flex: 1 1 auto; min-height: 0; overflow-y: auto/);
  assert.match(DRAWER_DESKTOP_STYLE, /snap-subpage\.is-book-picker \.snap-sub-body/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-bp-list \{ flex: 1 1 auto; min-height: 0; overflow-y: auto/);
});
