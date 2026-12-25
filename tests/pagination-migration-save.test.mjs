import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { DEFAULT_PAGE_SIZE, paginateList, renderPaginationBar } from '../pagination.js';
import { buildCharacterMigrationSummary, planPresetUpgrade } from '../version-migration.js';
import { renderDashboard } from '../dashboard.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('pagination slices lists cleanly above 24 items and renders minimal glass pagination bar', () => {
  assert.equal(DEFAULT_PAGE_SIZE, 24);
  const small = paginateList(Array.from({ length: 10 }, (_, i) => i), 1);
  assert.equal(small.hasPagination, false);
  assert.equal(small.totalPages, 1);
  assert.equal(renderPaginationBar({ key: 'k', page: 1, totalPages: 1, totalItems: 10 }), '');

  const big = paginateList(Array.from({ length: 50 }, (_, i) => i + 1), 2);
  assert.equal(big.hasPagination, true);
  assert.equal(big.totalPages, 3);
  assert.equal(big.page, 2);
  assert.deepEqual(big.items.slice(0, 3), [25, 26, 27]);
  assert.equal(big.items.length, 24);

  const clamped = paginateList(Array.from({ length: 50 }, (_, i) => i), 99);
  assert.equal(clamped.page, 3);
  assert.equal(clamped.items.length, 2);

  const html = renderPaginationBar({ key: 'char', page: 2, totalPages: 3, totalItems: 50 });
  assert.match(html, /‹ 上一页/);
  assert.match(html, /2 \/ 3/);
  assert.match(html, /下一页 ›/);
  assert.match(html, /data-page-jump="char"/);
});

test('version migration reports detailed matched/added/removed lists, honors custom overrides, and summarizes char diff', () => {
  const snapshot = {
    id: 's1',
    name: 'Scheme 1',
    charId: 'old.png',
    charName: 'Old Hero',
    scope: { preset: true },
    preset: {
      name: 'OldPreset',
      prompts: { p1: false, p_old: true },
      promptNames: { p1: 'System A', p_old: 'Old Prompt' },
    },
    regex: {
      character: ['r1', 'r_old'],
      names: { character: { r1: 'Keep Regex', r_old: 'Removed Regex' } },
    },
    worldbooks: { char: { primary: 'WB-Old', additional: [] } },
  };
  const sourcePreset = {
    name: 'OldPreset',
    prompts: [
      { id: 'p1', name: 'System A', enabled: true },
      { id: 'p_old', name: 'Old Prompt', enabled: true },
    ],
    groups: [],
    promptGroupMap: {},
  };
  const targetPreset = {
    name: 'NewPreset',
    prompts: [
      { id: 'p1', name: 'System A', enabled: true },
      { id: 'p_new', name: 'New Prompt', enabled: true },
    ],
    groups: [],
    promptGroupMap: {},
  };

  const plan = planPresetUpgrade(snapshot, sourcePreset, 'NewPreset', targetPreset, { p_new: false });
  assert.equal(plan.carried, 1);
  assert.equal(plan.added, 1);
  assert.equal(plan.details.matched[0].enabled, false);
  assert.equal(plan.details.added[0].name, 'New Prompt');
  assert.equal(plan.details.added[0].enabled, false);
  assert.equal(plan.removed, 1);
  assert.equal(plan.details.removed[0].name, 'Old Prompt');
  assert.equal(plan.updated.preset.prompts.p_new, false);

  const store = {
    bindings: { characters: { 'old.png': 's1' }, chats: { c1: 's1' }, chatChars: { c1: 'old.png' } },
  };
  const sum = buildCharacterMigrationSummary(store, snapshot, 'old.png', { id: 'new.png', name: 'New Hero', primaryWorldbook: 'WB-New' }, {
    primaryWorldbook: 'WB-New',
    regexes: [
      { id: 'r1', scriptName: 'Keep Regex' },
      { id: 'r2', scriptName: 'New Regex' },
    ],
  });
  assert.equal(sum.fromName, 'Old Hero');
  assert.equal(sum.toName, 'New Hero');
  assert.equal(sum.affectedBindings, 2);
  assert.equal(sum.primaryBookFrom, 'WB-Old');
  assert.equal(sum.primaryBookTo, 'WB-New');
  assert.deepEqual(sum.regexDiff.carried, ['Keep Regex']);
  assert.deepEqual(sum.regexDiff.added, ['New Regex']);
  assert.deepEqual(sum.regexDiff.removed, ['Removed Regex']);
});

test('version migration view, save scheme upgrades, unclipped green dot, mobile resize handle & sticky headers', () => {
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  assert.doesNotMatch(vmSrc, /选择新版本角色卡（含原地校准）/);
  assert.match(vmSrc, /适用于导入独立新版角色卡（或删旧导新）/);
  assert.match(vmSrc, /查看整体新版预设/);
  assert.match(vmSrc, /查看本次变动详情/);
  assert.match(vmSrc, /打开方案预设核对/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /subHeadHtml\('保存新方案'\)/);
  assert.doesNotMatch(subSrc, /subHeadHtml\('保存新快照'\)/);
  assert.match(subSrc, /专属临时头像（不覆盖原卡面）/);
  assert.match(subSrc, /绑定当前开场白/);
  assert.match(subSrc, /greetingCount = getCurrentCharacterGreetingCount\(\)/);
  assert.match(subSrc, /greeting !== null && greetingCount > 1/);
  assert.match(subSrc, /data-ss-wb-expand=/);
  // Preset & Reasoning must be adjacent in 4x2 grid
  const scopeBlock = subSrc.match(/const SCOPE_ITEMS = \[[\s\S]*?\];/)?.[0] || '';
  assert.match(scopeBlock, /\['preset',[\s\S]*?\['reasoning',/);

  // Home green dot is never clipped on the left
  const dashHtml = renderDashboard({ charInfo: { name: 'A' }, chatId: 'c1' });
  assert.match(dashHtml, /snap-dashboard-status-text/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-dashboard-persona-copy small i\s*\{[^}]*flex-shrink:\s*0;[^}]*margin-left:\s*2px;/);

  // Mobile bottom-right 36x36 resize handle is restored and touch-enabled
  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.match(drawerSrc, /isMobileViewport\(m\) && handle\.dataset\.resizeEdge !== 'bottom-right'/);
  assert.match(DRAWER_BASE_STYLE, /\.snap-resize-handle\.is-br\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;/);
  assert.match(DRAWER_BASE_STYLE, /\.snap-drawer\.is-mobile-sheet \.snap-resize-handle:not\(\.is-br\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-ss-wb-list \.snap-group-head,[\s\S]*?position:\s*sticky;/);
});
