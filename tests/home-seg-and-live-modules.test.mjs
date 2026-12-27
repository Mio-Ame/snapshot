import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getDashboardExtensionItems, renderCurrentStatusDashboard, renderDashboard } from '../dashboard.js';
import { pushHistoryEntry } from '../timelines.js';

const LAYOUT_POLISH_STYLES = fs.readFileSync(new URL('../styles/layout-polish.js', import.meta.url), 'utf8');

describe('Home 2-segment switcher & extension status entries', () => {
  it('hides TavernHelper scripts entry cleanly when tavernHelperAvailable is false', () => {
    const items = getDashboardExtensionItems({
      liveThemeName: 'Liquid Glass',
      liveApiSummary: 'Claude 3.7',
      tavernHelperAvailable: false,
      liveHelperScriptStats: { on: 3, total: 5 },
    });
    const keys = items.map(x => x.id);
    assert.deepEqual(keys, ['api', 'theme']);
    assert.equal(items.some(x => x.id === 'scripts'), false);
  });

  it('shows TavernHelper scripts entry with enabled/total count when tavernHelperAvailable is true', () => {
    const items = getDashboardExtensionItems({
      liveThemeName: 'Liquid Glass',
      liveApiSummary: 'Claude 3.7',
      tavernHelperAvailable: true,
      liveHelperScriptStats: { on: 3, total: 5 },
    });
    const keys = items.map(x => x.id);
    assert.deepEqual(keys, ['api', 'theme', 'scripts']);
    const scriptsItem = items.find(x => x.id === 'scripts');
    assert.equal(scriptsItem.value, '3/5');
  });

  it('keeps renderDashboard backward-compatible while renderCurrentStatusDashboard renders extension grid', () => {
    const baseHtml = renderDashboard({});
    assert.equal((baseHtml.match(/class="snap-dashboard-persona snap-dashboard-tile"/g) || []).length, 2);
    assert.equal((baseHtml.match(/class="snap-dashboard-stat snap-dashboard-tile"/g) || []).length, 3);
    assert.equal(baseHtml.includes('data-live-module='), false);

    const statusHiddenHtml = renderCurrentStatusDashboard({
      liveThemeName: 'Minimal Light',
      liveApiSummary: 'Gemini Pro',
      tavernHelperAvailable: false,
    });
    assert.equal(statusHiddenHtml.includes('data-live-module="theme"'), true);
    assert.equal(statusHiddenHtml.includes('data-live-module="api"'), true);
    assert.equal(statusHiddenHtml.includes('data-live-module="scripts"'), false);

    const statusShownHtml = renderCurrentStatusDashboard({
      liveThemeName: 'Minimal Light',
      liveApiSummary: 'Gemini Pro',
      tavernHelperAvailable: true,
      liveHelperScriptStats: { on: 2, total: 4 },
    });
    assert.equal(statusShownHtml.includes('data-live-module="scripts"'), true);
    assert.equal(statusShownHtml.includes('2/4'), true);
  });
});

describe('Live mode history push & no-op guard', () => {
  it('pushes history on real live theme change and rejects identical no-op change', () => {
    let stack = [];
    stack = pushHistoryEntry(stack, {
      label: '切换主题：Glass Dark',
      state: { kind: 'live-theme', themeName: 'Default' },
    }, { afterState: { kind: 'live-theme', themeName: 'Glass Dark' } });
    assert.equal(stack.length, 1);

    const next = pushHistoryEntry(stack, {
      label: '切换主题：Glass Dark',
      state: { kind: 'live-theme', themeName: 'Glass Dark' },
    }, { afterState: { kind: 'live-theme', themeName: 'Glass Dark' } });
    assert.equal(next.length, 1);
    assert.equal(next[0].state.themeName, 'Default');
  });

  it('pushes history on real live helper script toggle and rejects identical no-op state', () => {
    let stack = [];
    const before = { global: { s1: true, s2: false }, local: {} };
    const after = { global: { s1: false, s2: false }, local: {} };
    stack = pushHistoryEntry(stack, {
      label: '关闭脚本：s1',
      state: { kind: 'live-helper-scripts', scripts: before },
    }, { afterState: { kind: 'live-helper-scripts', scripts: after } });
    assert.equal(stack.length, 1);

    const next = pushHistoryEntry(stack, {
      label: '关闭脚本：s1',
      state: { kind: 'live-helper-scripts', scripts: after },
    }, { afterState: { kind: 'live-helper-scripts', scripts: { global: { s1: false, s2: false }, local: {} } } });
    assert.equal(next.length, 1);
    assert.equal(next[0].state.scripts.global.s1, true);
  });
});

describe('Source & CSS red-line compliance for 2-segment Home & live subpages', () => {
  it('wires 2-segment switcher in tabs.js and live subpages in subpages.js & api.js', () => {
    const tabsSrc = fs.readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
    const apiSrc = fs.readFileSync(new URL('../api.js', import.meta.url), 'utf8');
    const subSrc = fs.readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
    const tbActSrc = fs.readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');

    assert.ok(tabsSrc.includes('data-home-seg="schemes"'));
    assert.ok(tabsSrc.includes('data-home-seg="status"'));
    assert.ok(tabsSrc.includes('renderCurrentStatusDashboard'));

    assert.ok(apiSrc.includes("st.kind === 'live-theme'"));
    assert.ok(apiSrc.includes("st.kind === 'live-background'"));
    assert.ok(apiSrc.includes("st.kind === 'live-helper-scripts'"));
    assert.ok(apiSrc.includes("st.kind === 'live-api'"));
    assert.ok(apiSrc.includes('store.historyStack = pushHistoryEntry(store.historyStack,'));

    assert.ok(subSrc.includes('export function renderLiveThemeSubpage'));
    assert.ok(subSrc.includes('export function renderLiveScriptsSubpage'));
    assert.ok(subSrc.includes('export function renderLiveApiSubpage'));
    assert.ok(subSrc.includes('当前状态 · 实时生效'));

    assert.ok(tbActSrc.includes("t.closest('[data-home-seg]')"));
    assert.ok(tbActSrc.includes("t.closest('[data-live-module]')"));
  });

  it('contains narrow viewport 2-col fallback, iOS solid surface fallback, and zero :has() selectors', () => {
    assert.ok(LAYOUT_POLISH_STYLES.includes('.snap-home-seg'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('.snap-dashboard-ext-grid'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@media (max-width: 320px)'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@supports (-webkit-touch-callout: none)'));
    assert.equal(LAYOUT_POLISH_STYLES.includes(':has('), false);
  });
});
