import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  collectCharacterTokensText,
  collectPresetTokensText,
  collectWorldbookTokensSplit,
  computeTokenBreakdown,
  computeTokenBreakdownAsync,
  createCachedTokenCounter,
  estimateTokensFallback,
  formatTokenCompact,
} from '../token-stats.js';
import { renderTokenMicroBar } from '../dashboard.js';
import { renderCharTab, renderUserTab } from '../card-tabs.js';
import { createEmptyStore } from '../core.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';

test('token-stats estimates CJK/Latin text, caches host counts, splits WB blue/green, and formats compactly', async () => {
  assert.equal(estimateTokensFallback(''), 0);
  assert.ok(estimateTokensFallback('你好世界') > 0);
  assert.ok(estimateTokensFallback('Hello world!') > 0);
  assert.equal(formatTokenCompact(850, { approx: true }), '约 850');
  assert.equal(formatTokenCompact(1240, { approx: true }), '约 1.2k');
  assert.equal(formatTokenCompact(2300, { approx: false }), '2.3k');

  let calls = 0;
  const counter = createCachedTokenCounter(async text => {
    calls += 1;
    return text.length * 2;
  });
  const a = await counter.count('abc');
  const b = await counter.count('abc');
  assert.deepEqual(a, { tokens: 6, approx: false });
  assert.deepEqual(b, { tokens: 6, approx: false });
  assert.equal(calls, 1);

  assert.equal(collectPresetTokensText([
    { enabled: true, marker: false, content: 'System A' },
    { enabled: false, marker: false, content: 'Off' },
    { enabled: true, marker: true, content: 'Marker' },
  ]), 'System A');

  const wb = collectWorldbookTokensSplit([
    { enabled: true, constant: true, content: 'Blue lore' },
    { enabled: true, constant: false, content: 'Green lore' },
    { enabled: false, constant: true, content: 'Disabled' },
  ]);
  assert.equal(wb.constantText, 'Blue lore');
  assert.equal(wb.greenEntryCount, 1);

  assert.equal(
    collectCharacterTokensText({ description: 'Desc', personality: 'Calm', scenario: '', firstMes: 'Hi' }),
    'Desc\nCalm\nHi',
  );

  const syncStats = computeTokenBreakdown({
    preset: 'System prompt',
    charWorldbook: wb.constantText,
    otherWorldbook: '',
    character: 'Character desc',
    persona: 'User bio',
    charGreenCount: wb.greenEntryCount,
    charWorldbookGreen: wb.greenText,
  });
  assert.equal(syncStats.approx, true);
  assert.equal(syncStats.greenEntryCount, 1);
  assert.equal(syncStats.items.length, 5);
  assert.equal(syncStats.greenItems.length, 2);
  assert.ok(syncStats.total > 0);

  const asyncStats = await computeTokenBreakdownAsync({
    preset: 'abcd',
    charWorldbook: 'ef',
    otherWorldbook: '',
    character: '',
    persona: '',
    charGreenCount: 2,
    charWorldbookGreen: 'gh',
    otherGreenCount: 1,
    otherWorldbookGreen: 'ij',
  }, counter);
  assert.equal(asyncStats.approx, false);
  assert.equal(asyncStats.total, 12);
  assert.equal(asyncStats.greenEntryCount, 3);
  assert.equal(asyncStats.greenTotalTokens, 8);

  const collapsedHtml = renderTokenMicroBar(asyncStats, false);
  assert.match(collapsedHtml, /常驻 12 · 绿灯 \+8/);
  assert.doesNotMatch(collapsedHtml, /snap-token-bar-body/);
  const expandedHtml = renderTokenMicroBar(asyncStats, true);
  assert.match(expandedHtml, /snap-token-bar-body/);
  assert.match(expandedHtml, /预设提示词/);
  assert.match(expandedHtml, /角色世界书/);
  assert.match(expandedHtml, /其他世界书/);
  assert.match(expandedHtml, /蓝灯/);
  assert.match(expandedHtml, /绿灯/);
  assert.match(expandedHtml, /角色设定/);
  assert.match(expandedHtml, /用户人设/);
  assert.match(expandedHtml, /常驻合计/);
  assert.match(expandedHtml, /按词触发/);
  assert.doesNotMatch(expandedHtml, /绿灯池/);
  assert.doesNotMatch(expandedHtml, /另有 .* 绿灯按词触发/);
});

test('Appearance and Settings have clean boundaries without Custom CSS library or redundant Done button', () => {
  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const appFn = subpagesSrc.match(/export function renderAppearanceSubpage[\s\S]*?\n\}/)?.[0] || '';
  const setFn = subpagesSrc.match(/export function renderSettingsSubpage[\s\S]*?\n\}/)?.[0] || '';

  assert.match(appFn, /明暗外观/);
  assert.match(appFn, /质感预设/);
  assert.match(appFn, /氛围色调/);
  assert.match(appFn, /细节微调/);
  assert.doesNotMatch(appFn, /收起入口与快捷键|自定义 CSS 方案库|Alt \+ Shift \+ R|snap-css-|snap-skin-panel-color|完成/);
  assert.match(appFn, /shell\.elSubFoot\.hidden = true;/);

  assert.match(setFn, /悬浮面板与收起入口/);
  assert.match(setFn, /切聊天\/角色自动应用绑定方案/);
  assert.match(setFn, /导出全部方案/);
  assert.doesNotMatch(setFn, /Alt \+ Shift \+ R|完成/);
  assert.match(setFn, /shell\.elSubFoot\.hidden = true;/);

  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(indexSrc, /emergencyDisableCustomCss|snap-css-save-btn|CUSTOM_CSS_TEMPLATE/);
});

test('Global details triangles are hidden, armed buttons stay crisp crimson, and User/Char copy matches polish spec', () => {
  assert.match(DRAWER_BASE_STYLE, /details > summary\s*\{\s*list-style:\s*none;/);
  assert.match(DRAWER_BASE_STYLE, /::-webkit-details-marker/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-details-chev\s*\{[^}]*width:\s*14px/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-btn:hover:not\(:disabled\):not\(\.primary\):not\(\.active\):not\(\.armed\)/);
  assert.match(DRAWER_CONTROL_STYLE, /rgba\(217,\s*74,\s*74,\s*0\.90\)/);
  assert.match(DRAWER_DESKTOP_STYLE, /\.snap-lock-button\s*\{[^}]*border-radius:\s*50%/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /const backupName = '默认原版';/);
  assert.match(apiSrc, /togglePersonaChatLock\(avatarId\)/);
  assert.match(apiSrc, /getCharacterDetails\(charIdOrAvatar\)/);

  const shell = {
    elToolbar: { innerHTML: '' },
    elBody: { innerHTML: '' },
    elFooter: { innerHTML: '', hidden: false },
    isConfirmArmed: key => key === 'pv-del:v1',
  };
  const store = createEmptyStore();
  store.personaVersions.p1 = [{ id: 'v1', name: '默认原版', displayName: 'Alice', description: 'hi' }];
  const state = {
    tab: 'char',
    store,
    charInfo: { id: 'c1', name: 'Hero' },
    characters: [{ id: 'c1', name: 'Hero', avatar: 'h.png' }, { id: 'c2', name: 'Alt', avatar: 'a.png' }],
    selectedCharId: 'c2',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charSwitchApplySnap: false,
    charGreetingIdx: { c2: 1 },
    getCharacterDetails: id => id === 'c2' ? {
      id: 'c2',
      name: 'Alt',
      description: 'Character full bio',
      personality: 'Gentle',
      scenario: 'Academy',
      creatorNotes: 'Note here',
      firstMes: 'Hello 1',
      alternateGreetings: ['Hello 2'],
      primaryWorldbook: 'WB-Alt',
    } : null,
    currentPersona: { avatar_id: 'p1', name: 'Alice', description: 'hi', isBoundToCurrentChat: false },
    personas: [{ avatar_id: 'p1', name: 'Alice', description: 'hi', isBoundToCurrentChat: false }],
    selectedPersonaId: 'p1',
    userView: 'main',
    userSearch: '',
    userTagFilter: '',
    userCreatingTag: false,
    userInlineEditor: '',
    expandedPvIds: new Set(['v1']),
  };

  renderCharTab(shell, state);
  assert.match(shell.elBody.innerHTML, /class="snap-btn compact primary" data-char-enter="c2"/);
  assert.match(shell.elBody.innerHTML, /Character full bio/);
  assert.match(shell.elBody.innerHTML, /性格与场景/);
  assert.match(shell.elBody.innerHTML, /作者备注/);
  assert.match(shell.elBody.innerHTML, /Hello 2/);
  assert.match(shell.elBody.innerHTML, /data-char-open-wb="WB-Alt"/);
  assert.match(shell.elBody.innerHTML, /进卡默认方案/);
  assert.doesNotMatch(shell.elBody.innerHTML, /插件选中|保存标注|进入聊天 \/ 切换原生角色/);

  state.tab = 'user';
  renderUserTab(shell, state);
  assert.match(shell.elBody.innerHTML, /确认删除/);
  assert.match(shell.elBody.innerHTML, /应用到酒馆/);
  assert.doesNotMatch(shell.elBody.innerHTML, /放回原生|data-pv-close=/);
  assert.match(shell.elBody.innerHTML, /锁定到当前聊天/);
  assert.match(shell.elBody.innerHTML, /snap-details-chev/);
});
