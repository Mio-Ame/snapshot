import test from 'node:test';
import assert from 'node:assert/strict';

import { createEmptyStore } from '../core.js';
import { getDashboardRows, renderDashboard } from '../dashboard.js';
import { groupRegexScripts, isRegexScriptInGroup } from '../regex-group-model.js';
import { togglePersonaCardSelection } from '../persona-card-selection.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';
import { renderUserTab } from '../card-tabs.js';
import { renderCharTab } from '../card-tabs.js';
import { buildSkinCssVars, createDefaultSkinSettings, sanitizeSkinSettings, SKIN_PRESETS } from '../skin.js';
import { resolveWorldbookDisplayLabel } from '../worldbook-display.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { readFileSync } from 'node:fs';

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
  assert.equal(rows[3].value, '2 条');
  assert.equal(rows[3].detail, 'Current Preset');
  assert.equal(rows[4].value, '4 条');
  assert.doesNotMatch(rows[2].detail, /已启用/);
  assert.doesNotMatch(rows[4].detail, /当前范围/);
  const dashboard = renderDashboard({});
  assert.equal((dashboard.match(/data-dashboard-tab=/g) || []).length, 5);
  assert.equal((dashboard.match(/snap-dashboard-persona snap-dashboard-tile/g) || []).length, 2);
  assert.equal((dashboard.match(/snap-dashboard-stat snap-dashboard-tile/g) || []).length, 3);
  assert.match(dashboard, /未选择角色/);
});

test('Char list always pins the Tavern-current conversation above filtered cards', () => {
  const shell = { elToolbar: {}, elBody: {} };
  const state = {
    charInfo: { id: 'active' },
    characters: [{ id: 'other', name: 'Search match' }, { id: 'active', name: 'Current conversation' }],
    store: { charMeta: {}, bindings: { characters: {} }, snapshots: [], charTags: [] },
    selectedCharId: '',
    charTagFilter: '',
    charSearch: 'Search match',
    charCreatingTag: false,
  };
  renderCharTab(shell, state);
  const activeIndex = shell.elBody.innerHTML.indexOf('data-char-select="active"');
  const otherIndex = shell.elBody.innerHTML.indexOf('data-char-select="other"');
  assert.ok(activeIndex >= 0 && otherIndex > activeIndex);
  assert.match(shell.elBody.innerHTML, /当前对话/);
  assert.doesNotMatch(shell.elBody.innerHTML, /快照 0/);
});

test('worldbook display mode gives bound role names a subtitle and preserves original names', () => {
  const names = new Map([['Character Book', ['Role A', 'Role B']]]);
  assert.deepEqual(resolveWorldbookDisplayLabel('Character Book', names, 'role'), {
    primary: 'Role A / Role B', subtitle: 'Character Book', isCharLabel: true,
  });
  assert.deepEqual(resolveWorldbookDisplayLabel('Character Book', names, 'original'), {
    primary: 'Character Book', subtitle: '', isCharLabel: false,
  });
});

test('floating glass skin keeps requested defaults and honors DIY opacity and blur', () => {
  const defaults = createDefaultSkinSettings();
  assert.equal(defaults.opacity, 58);
  assert.equal(defaults.blur, 36);
  const custom = sanitizeSkinSettings({ ...defaults, opacity: 73, blur: 13 });
  const vars = buildSkinCssVars(custom).vars;
  assert.equal(vars['--snap-glass'], 'rgba(248, 249, 252, 0.73)');
  assert.equal(vars['--snap-glass-filter'], 'blur(13px) saturate(185%)');
});

test('light and dark presets meet WCAG AA contrast ratios for primary text, accent and translucent slate CTA', () => {
  const parseColor = str => {
    if (str.startsWith('#')) {
      return [1, 3, 5].map(i => parseInt(str.slice(i, i + 2), 16)).concat([1]);
    }
    const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : [0, 0, 0, 1];
  };
  const blend = (fg, bg) => [0, 1, 2].map(i => Math.round(fg[i] * fg[3] + bg[i] * (1 - fg[3])));
  const lum = rgb => rgb.slice(0, 3)
    .map(v => v / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  for (const preset of SKIN_PRESETS) {
    const { vars } = buildSkinCssVars(preset);
    const panelRgb = parseColor(preset.panelColor);
    const ctaEff = blend(parseColor(vars['--snap-cta-bg']), panelRgb);
    const ctaHoverEff = blend(parseColor(vars['--snap-cta-bg-hover']), panelRgb);
    assert.ok(ratio(parseColor(vars['--snap-ink']), panelRgb) >= 4.5, `${preset.id} ink contrast`);
    if (vars['--snap-muted'].startsWith('#')) {
      assert.ok(ratio(parseColor(vars['--snap-muted']), panelRgb) >= 4.5, `${preset.id} muted contrast`);
    }
    assert.ok(ratio(parseColor(vars['--snap-accent-ink']), parseColor(vars['--snap-accent'])) >= 4.5, `${preset.id} accent contrast`);
    // Translucent glass CTA meets >= 3.0 AA UI contrast at rest and >= 4.2 on hover (dark mode >= 4.5 at rest).
    assert.ok(ratio(parseColor(vars['--snap-cta-ink']), ctaEff) >= (preset.isDark ? 4.5 : 3.0), `${preset.id} CTA contrast`);
    assert.ok(ratio(parseColor(vars['--snap-cta-ink']), ctaHoverEff) >= 4.2, `${preset.id} CTA hover contrast`);
  }
});

test('home header removes duplicate subtitle, worldbook cleans duplicate footer and unlabeled switch, picker hides scrollbar', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const headerFn = tabsSrc.match(/export function renderHeader[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(headerFn, /snap-subtitle/);
  assert.doesNotMatch(headerFn, /角色:/);

  const footerFn = tabsSrc.match(/export function renderFooter[\s\S]*?\n\}/)?.[0] || '';
  assert.match(footerFn, /shell\.elFooter\.hidden = true;/);
  assert.doesNotMatch(footerFn, /共 \$\{state\.characters\.length\} 张角色卡/);
  assert.doesNotMatch(footerFn, /共 \$\{state\.personas\.length\} 个 User/);
  assert.doesNotMatch(footerFn, /当前:/);
  assert.doesNotMatch(footerFn, /预设:/);
  assert.doesNotMatch(footerFn, /范围:/);

  const wbFn = tabsSrc.match(/export function renderWorldbookTab[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(wbFn, /snap-wb-role-badge|snap-wb-mount-chip/);
  assert.match(wbFn, /挂载为全局世界书/);
  assert.match(wbFn, /取消全局挂载/);
  assert.match(wbFn, /id="snap-wb-global-btn"/);
  assert.match(wbFn, /id="snap-wb-onlyon-btn"[^>]*>\$\{state\.wbOnlyOn \? `已开 \$\{onCount\}` : '只看已开'\}/);
  const wbToolbar = wbFn.match(/shell\.elToolbar\.innerHTML = `[\s\S]*?`;/)?.[0] || '';
  assert.doesNotMatch(wbToolbar, /class="snap-switch"/);

  assert.match(DRAWER_CARD_STYLE, /\.snap-chip-strip[\s\S]*?scrollbar-width: none !important/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-bp-filters[\s\S]*?scrollbar-width: none !important/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(drawerSrc, /snap-backdrop/);
  assert.match(drawerSrc, /aria-modal="false"/);
  const pickerSrc = readFileSync(new URL('../worldbook-picker.js', import.meta.url), 'utf8');
  assert.match(pickerSrc, /label !== '全部世界书'/);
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

test('User lock is an accessible circular glass button indicating chat lock state', () => {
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
    personas: [{ avatar_id: 'u1', name: 'Locked User', description: 'A short description', lorebook: '', isBoundToCurrentChat: true }],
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
  assert.match(shell.elBody.innerHTML, /<button[^>]+class="snap-lock-button is-locked"[^>]+data-p-lock="u1"/);
  assert.match(shell.elBody.innerHTML, /取消聊天锁定/);
});

test('desktop floating panel sets 520px default width, readable type and independent worldbook scroll', () => {
  const baseSrc = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
  assert.match(baseSrc, /width: 520px/);
  assert.match(baseSrc, /min-width: 360px/);
  assert.match(baseSrc, /min-height: 460px/);
  assert.match(baseSrc, /max-width: 90vw/);
  assert.match(baseSrc, /max-height: 90vh/);
  assert.match(baseSrc, /border-radius: 22px/);
  assert.match(baseSrc, /container-type: inline-size/);
  assert.match(DRAWER_DESKTOP_STYLE, /--chrono-fs-page-title/);
  assert.match(DRAWER_DESKTOP_STYLE, /--chrono-fs-section/);
  assert.match(DRAWER_DESKTOP_STYLE, /--chrono-fs-meta/);
  assert.match(DRAWER_DESKTOP_STYLE, /snap-bp-list \{ flex: 1 1 auto; min-height: 0; overflow-y: auto/);
  assert.match(DRAWER_DESKTOP_STYLE, /snap-subpage\.is-book-picker \.snap-sub-body/);
});
