import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getBentoModuleItems, getDashboardExtensionItems, renderCurrentStatusDashboard, renderDashboard, renderStatusHeroSection } from '../dashboard.js';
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
    assert.ok(LAYOUT_POLISH_STYLES.includes('.snap-bento-grid'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@media (max-width: 290px)'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@supports (-webkit-touch-callout: none)'));
    assert.equal(LAYOUT_POLISH_STYLES.includes(':has('), false);
  });
});

describe('Apple Bento Current-Status Hero & 6-Module Grid', () => {
  it('renders dedicated Hero container with 58px avatar, persona excerpt, placeholder icon, and minimal theme hook', () => {
    const htmlWithPersona = renderStatusHeroSection({
      charInfo: { id: 'c1', name: '林栖', avatar: 'linqi.png' },
      chatId: 'chat_01',
      currentPersona: { avatar_id: 'u1.png', name: '阿茶', title: '日常版', description: '喜欢喝乌龙茶、常驻雨夜咖啡馆的自由插画师。' },
    });
    assert.ok(htmlWithPersona.includes('data-hero-theme="minimal"'));
    assert.ok(htmlWithPersona.includes('snap-bento-avatar'));
    assert.ok(htmlWithPersona.includes('林栖'));
    assert.ok(htmlWithPersona.includes('阿茶'));
    assert.ok(htmlWithPersona.includes('日常版'));
    assert.ok(htmlWithPersona.includes('喜欢喝乌龙茶'));

    const htmlEmpty = renderStatusHeroSection({});
    assert.ok(htmlEmpty.includes('is-placeholder'));
    assert.ok(htmlEmpty.includes('未选择角色'));
  });

  it('builds 6 Bento modules when TavernHelper is installed and cleanly hides scripts to 5 when uninstalled', () => {
    const five = getBentoModuleItems({
      globalWorldbooks: ['世界观A'],
      loadedPresetName: '默认预设',
      dashboardRegexCount: 6,
      dashboardRegexBreakdown: { global: 4, character: 0, preset: 2 },
      liveApiSummary: 'Gemini 2.5 Pro',
      liveThemeName: 'Apple Light',
      tavernHelperAvailable: false,
    });
    assert.deepEqual(five.map(x => x.id), ['worldbook', 'preset', 'regex', 'api', 'theme']);

    const six = getBentoModuleItems({
      globalWorldbooks: ['世界观A'],
      loadedPresetName: '默认预设',
      dashboardRegexCount: 6,
      liveApiSummary: 'Gemini 2.5 Pro',
      liveThemeName: 'Apple Light',
      tavernHelperAvailable: true,
      liveHelperScriptStats: { on: 3, total: 5 },
    });
    assert.deepEqual(six.map(x => x.id), ['worldbook', 'preset', 'regex', 'api', 'theme', 'scripts']);
    assert.equal(six.find(x => x.id === 'scripts').metric, '3/5');
  });

  it('includes responsive Bento CSS for 240-280px narrow, iOS solid fallback, and zero :has()', () => {
    assert.ok(LAYOUT_POLISH_STYLES.includes('.snap-bento-hero'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('.snap-bento-grid'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('width: 56px;'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@media (max-width: 290px)'));
    assert.ok(LAYOUT_POLISH_STYLES.includes('@media (max-width: 255px)'));
    assert.equal(LAYOUT_POLISH_STYLES.includes(':has('), false);
  });
});

describe('Anti-regression guards: 56px avatar containment, transparent seg bar & zero filler title', () => {
  it('locks .snap-bento-avatar to 56x56 with position: relative and overrides .snap-thumb-img absolute escape', () => {
    assert.match(LAYOUT_POLISH_STYLES, /\.snap-bento-avatar\s*\{[^}]*position:\s*relative;[^}]*width:\s*56px;[^}]*height:\s*56px;[^}]*max-width:\s*56px;[^}]*max-height:\s*56px;[^}]*overflow:\s*hidden;/);
    assert.match(LAYOUT_POLISH_STYLES, /\.snap-bento-avatar \.snap-thumb-img\s*\{[^}]*position:\s*static\s*!important;[^}]*inset:\s*auto\s*!important;[^}]*width:\s*56px;[^}]*height:\s*56px;/);
  });

  it('keeps .snap-home-seg-bar and bottom pagination outer bar transparent without hardcoded solid grey/white bars', () => {
    assert.match(LAYOUT_POLISH_STYLES, /\.snap-home-seg-bar\s*\{[^}]*background:\s*transparent;/);
    assert.match(LAYOUT_POLISH_STYLES, /\.snap-footer\.is-pagination-bar[\s\S]*?background:\s*transparent;/);
    assert.equal(LAYOUT_POLISH_STYLES.includes('#e9ecf1'), false);
    assert.equal(LAYOUT_POLISH_STYLES.includes('--snap-tile-solid'), false);
    const tabsSrc = fs.readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
    assert.ok(tabsSrc.includes('class="snap-home-seg-bar"'));
    assert.ok(tabsSrc.includes('class="snap-seg snap-home-seg"'));
    assert.equal(tabsSrc.includes('当前酒馆实时状态'), false);
  });
});
