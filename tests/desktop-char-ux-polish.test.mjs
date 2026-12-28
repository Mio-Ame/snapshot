import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildHomeSnapshotSummary,
  createEmptyStore,
  needsLazyCharacterFetch,
  resolveCharacterDescriptionText,
  sanitizeStore,
} from '../core.js';
import { DEFAULT_PANEL_WIDTH, computeDefaultPanelRect } from '../floating-panel.js';
import { normalizePageSize, paginateList, renderPaginationBar } from '../pagination.js';
import { buildSnapshotSelectorItems } from '../selector-model.js';
import { renderCharTab, renderUserTab } from '../card-tabs.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';

test('desktop >=1024px opens at 520px width and ~78vh height', () => {
  assert.equal(DEFAULT_PANEL_WIDTH, 520);
  const wide = computeDefaultPanelRect({ width: 1440, height: 900, offsetTop: 0 }, 'left');
  assert.equal(wide.width, 520);
  assert.equal(wide.height, Math.round(900 * 0.78));

  const compact = computeDefaultPanelRect({ width: 800, height: 900, offsetTop: 0 }, 'left');
  assert.equal(compact.width, 480);
});

test('buildHomeSnapshotSummary shows concrete preset, persona, books and model', () => {
  const txt = buildHomeSnapshotSummary({
    scope: { preset: true, persona: true, worldbooks: true, api: true },
    preset: { name: 'Gemini-v0.1.5' },
    persona: { name: '池清涟', versionName: '切换前备份' },
    worldbooks: { entries: { wb1: {}, wb2: {} } },
    api: { model: 'gemini-2.5-pro' },
  }, { isCharBound: true });
  assert.match(txt, /Gemini-v0\.1\.5/);
  assert.match(txt, /池清涟/);
  assert.match(txt, /2 本书/);
  assert.match(txt, /gemini-2\.5-pro/);
  assert.match(txt, /已绑角色/);
  assert.doesNotMatch(txt, /(?:^|·\s*)预设(?:\s*·|$)/);
});

test('buildSnapshotSelectorItems deduplicates identical group and charName with clean 2-line metadata', () => {
  const [dup, diff] = buildSnapshotSelectorItems([
    {
      id: 's1',
      name: '方案一',
      group: '宁为瑜',
      charName: '宁为瑜',
      updatedAt: 1700000000000,
      scope: { preset: true, worldbooks: true },
      preset: { name: 'PresetA' },
      worldbooks: { entries: { w1: {} } },
    },
    {
      id: 's2',
      name: '方案二',
      group: '通用',
      charName: '沈清',
      updatedAt: 1700000000000,
      scope: { preset: true },
      preset: { name: 'PresetB' },
    },
  ]);

  assert.equal(dup.groupLabel, '宁为瑜');
  assert.deepEqual(dup.badges, []);
  assert.deepEqual(dup.tags, []);
  assert.ok(dup.timeLabel);
  assert.equal(dup.subtitle, 'PresetA · 1 本书');
  assert.doesNotMatch(dup.subtitle, /宁为瑜/);

  assert.equal(diff.groupLabel, '通用');
  assert.match(diff.subtitle, /^沈清 · PresetB/);
});

test('pageSize persists in store and pinned pagination renders 10/15/25/50 controls', () => {
  assert.equal(createEmptyStore().settings.pageSize, 25);
  assert.equal(sanitizeStore({ settings: { pageSize: 50 } }).settings.pageSize, 50);
  assert.equal(sanitizeStore({ settings: { pageSize: 12 } }).settings.pageSize, 15);
  assert.equal(sanitizeStore({ settings: { pageSize: 24 } }).settings.pageSize, 25);
  assert.equal(sanitizeStore({ settings: { pageSize: 99 } }).settings.pageSize, 25);
  assert.equal(normalizePageSize(12), 15);
  assert.equal(normalizePageSize(24), 25);
  assert.equal(normalizePageSize(10), 10);

  const paged = paginateList(Array.from({ length: 30 }, (_, i) => i), 1, 15);
  assert.equal(paged.totalPages, 2);

  const barHtml = renderPaginationBar({
    key: 'char',
    page: 1,
    totalPages: 3,
    totalItems: 30,
    pageSize: 10,
    showPageSize: true,
    pinned: true,
  });
  assert.match(barHtml, /snap-pagination is-pinned/);
  assert.match(barHtml, /snap-page-pill/);
  assert.match(barHtml, /data-page-size-select="char"/);
  assert.match(barHtml, /10\/页/);
  assert.match(barHtml, /15\/页/);
  assert.match(barHtml, /25\/页/);
  assert.match(barHtml, /50\/页/);
});

test('character description fallback and lazy fetch detection handle stub host entries', () => {
  assert.equal(resolveCharacterDescriptionText({ description: 'Desc', personality: 'Pers' }), 'Desc');
  assert.equal(resolveCharacterDescriptionText({ description: '', personality: 'Calm', scenario: 'Rain' }), '性格：Calm\n\n场景：Rain');
  assert.equal(resolveCharacterDescriptionText({ description: '', personality: '', scenario: '' }), '');

  assert.equal(needsLazyCharacterFetch({ description: '', personality: '', scenario: '', firstMes: '' }), true);
  assert.equal(needsLazyCharacterFetch({ description: '', _loaded: true }), false);
  assert.equal(needsLazyCharacterFetch({ description: 'Has bio' }), false);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /fetchFullCharacterDetails\(charIdOrAvatar\)/);
  assert.match(apiSrc, /\/api\/characters\/get/);
});

test('Char/User render pinned pagination, collapsible active card, vertical greetings, clean labels & wide split', () => {
  const makeShell = () => ({
    elToolbar: { innerHTML: '' },
    elBody: { innerHTML: '' },
    elFooter: {
      innerHTML: '',
      hidden: true,
      _classes: new Set(),
      classList: {
        toggle(cls, on) { if (on) this._s.add(cls); else this._s.delete(cls); },
        remove(...cls) { cls.forEach(c => this._s.delete(c)); },
        contains(cls) { return this._s.has(cls); },
      },
    },
    isConfirmArmed: () => false,
  });
  const shell = makeShell();
  shell.elFooter.classList._s = shell.elFooter._classes;

  const store = createEmptyStore();
  const state = {
    tab: 'char',
    store,
    charInfo: { id: 'c1', name: 'Hero' },
    characters: [{ id: 'c1', name: 'Hero', avatar: 'h.png' }, { id: 'c2', name: 'Alt', avatar: 'a.png' }],
    selectedCharId: 'c1',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charSwitchApplySnap: false,
    charGreetingIdx: { c1: 0 },
    charSectionOpen: { 'c1:versions': true },
    charDetailsLoading: new Set(),
    charWideSplit: false,
    getCharacterDetails: () => ({
      id: 'c1',
      name: 'Hero',
      description: 'Main bio',
      personality: 'Kind',
      scenario: 'City',
      creatorNotes: 'Author note',
      firstMes: 'Hello 1',
      alternateGreetings: ['Hello 2', 'Hello 3'],
      primaryWorldbook: 'WB-1',
    }),
    currentPersona: { avatar_id: 'p1', name: 'Alice', description: 'hi' },
    personas: [{ avatar_id: 'p1', name: 'Alice', description: 'hi' }],
    selectedPersonaId: '',
    userView: 'main',
    userSearch: '',
    userTagFilter: '',
    userCreatingTag: false,
    userInlineEditor: '',
    expandedPvIds: new Set(),
  };

  renderCharTab(shell, state);
  assert.match(shell.elBody.innerHTML, /snap-char-card-chev/);
  assert.match(shell.elBody.innerHTML, /开场白预览（共 3 条）/);
  assert.match(shell.elBody.innerHTML, /snap-char-greet-head/);
  assert.match(shell.elBody.innerHTML, /data-char-fold="c1::versions"/);
  assert.match(shell.elBody.innerHTML, /snap-char-fold is-open" data-char-fold="c1::versions"/);
  assert.match(shell.elBody.innerHTML, /data-char-fold="c1::tags"/);
  assert.match(shell.elBody.innerHTML, /data-char-fold="c1::note"/);
  assert.match(shell.elBody.innerHTML, /添加角色备注…/);
  assert.doesNotMatch(shell.elBody.innerHTML, /版本分组、备注与标签|版本如 v2\/AU/);
  assert.doesNotMatch(shell.elBody.innerHTML, /snap-pagination/);
  // <= 10 items hides pagination footer cleanly
  assert.equal(shell.elFooter.hidden, true);

  // Wide split >=680px mode
  state.charWideSplit = true;
  renderCharTab(shell, state);
  assert.match(shell.elBody.innerHTML, /snap-char-layout is-wide-split/);
  assert.match(shell.elBody.innerHTML, /snap-char-detail-pane/);

  // User tab pinned footer
  state.tab = 'user';
  renderUserTab(shell, state);
  assert.doesNotMatch(shell.elBody.innerHTML, /snap-pagination/);
  assert.equal(shell.elFooter.hidden, true);

  // Token unit & CSS rules
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tabsSrc, /\btok\b/);
  assert.match(tabsSrc, /约 \$\{tokens\} Token/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-char-greet-head\s*\{[^}]*flex-direction:\s*column;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-plan-summary\s*\{[^}]*white-space:\s*nowrap;[^}]*text-overflow:\s*ellipsis;/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-dashboard-stat-sub\s*\{[^}]*white-space:\s*nowrap;[^}]*text-overflow:\s*ellipsis;/);
});
