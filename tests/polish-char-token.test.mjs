import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildActualPromptBreakdown,
  collectCharacterTokensText,
  collectPresetTokensText,
  collectWorldbookTokensSplit,
  computeTokenBreakdown,
  computeTokenBreakdownAsync,
  createCachedTokenCounter,
  estimateTokensFallback,
  formatTokenCount,
  formatTokenPct,
} from '../token-stats.js';
import { renderTokenCardContent, renderTokenMicroBar } from '../dashboard.js';
import { renderCharTab, renderUserTab } from '../card-tabs.js';
import { createEmptyStore } from '../core.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';

test('token-stats formats exact commas & 万 (zero k), caches host counts, builds 6-category & WB drilldown', async () => {
  assert.equal(estimateTokensFallback(''), 0);
  assert.ok(estimateTokensFallback('你好世界') > 0);
  assert.ok(estimateTokensFallback('Hello world!') > 0);
  assert.equal(formatTokenCount(0), '0');
  assert.equal(formatTokenCount(4100), '4,100');
  assert.equal(formatTokenCount(25200), '25,200');
  assert.equal(formatTokenCount(4100, { compact: true }), '4,100');
  assert.equal(formatTokenCount(16000, { compact: true }), '1.6万');
  assert.equal(formatTokenCount(25200, { compact: true }), '2.52万');
  assert.equal(formatTokenCount(25200, { estimated: true }), '25,200');
  assert.doesNotMatch(formatTokenCount(25200, { compact: true }), /[kK~]/);
  assert.equal(formatTokenPct(0, 100), '0%');
  assert.equal(formatTokenPct(1, 500), '<1%');
  assert.equal(formatTokenPct(50, 200), '25%');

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
    character: 'Character desc',
    persona: 'User bio',
    chatHistory: 'Hello there',
    otherInject: '',
    worldbooks: [
      { name: 'BookA', displayName: 'BookA', role: 'primary', constantText: wb.constantText, greenText: wb.greenText, constantCount: 1, greenCount: 1, totalEntries: 3 },
    ],
    mountedBookCount: 1,
    includeChat: true,
  });
  assert.equal(syncStats.approx, true);
  assert.equal(syncStats.greenEntryCount, 1);
  assert.equal(syncStats.categories.length, 5); // otherInject hidden when 0
  assert.ok(syncStats.total > 0);
  assert.equal(syncStats.wbBreakdown.books[0].roleTag, '主绑');

  const asyncStats = await computeTokenBreakdownAsync({
    preset: 'abcd',
    character: 'ef',
    persona: 'gh',
    chatHistory: 'ij',
    otherInject: 'kl',
    worldbooks: [
      { name: 'MainBook', displayName: '主书', role: 'primary', constantText: 'mnop', greenText: 'qr', constantCount: 2, greenCount: 1, totalEntries: 3 },
      { name: 'AuxBook', displayName: '副书', role: 'additional', constantText: 'st', greenText: '', constantCount: 1, greenCount: 0, totalEntries: 1 },
    ],
    mountedBookCount: 2,
    includeChat: true,
  }, counter);
  assert.equal(asyncStats.approx, false);
  assert.equal(asyncStats.total, 40); // preset 8 + char 4 + persona 4 + chat 4 + other 4 + wb 16
  assert.equal(asyncStats.categories.length, 6);
  assert.equal(asyncStats.wbBreakdown.constantTokens, 12);
  assert.equal(asyncStats.wbBreakdown.greenTokens, 4);
  assert.equal(asyncStats.wbBreakdown.constantCount, 3);
  assert.equal(asyncStats.wbBreakdown.greenCount, 1);

  const collapsedHtml = renderTokenMicroBar(asyncStats, false);
  assert.match(collapsedHtml, /当前上下文 40/);
  assert.doesNotMatch(collapsedHtml, /snap-token-bar-body/);
  assert.doesNotMatch(collapsedHtml, /\d+k\b/i);

  const expandedHtml = renderTokenMicroBar(asyncStats, true, { viewMode: 'estimate', wbExpanded: false });
  assert.match(expandedHtml, /snap-tok-stack/);
  assert.match(expandedHtml, /当前预估/);
  assert.match(expandedHtml, /上轮实际/);
  assert.match(expandedHtml, /世界书/);
  assert.match(expandedHtml, /预设/);
  assert.match(expandedHtml, /Char 描述/);
  assert.match(expandedHtml, /User 人设/);
  assert.match(expandedHtml, /聊天历史/);
  assert.match(expandedHtml, /其他注入/);
  assert.doesNotMatch(expandedHtml, /snap-tok-wb-drill/); // default collapsed

  const drillHtml = renderTokenMicroBar(asyncStats, true, { viewMode: 'estimate', wbExpanded: true });
  assert.match(drillHtml, /snap-tok-wb-drill/);
  assert.match(drillHtml, /常驻 · 3 条/);
  assert.match(drillHtml, /按词触发 · 1 条/);
  assert.match(drillHtml, /主绑/);
  assert.match(drillHtml, /附加/);
  assert.doesNotMatch(drillHtml, /蓝灯|绿灯/);

  const actualEmptyHtml = renderTokenMicroBar(asyncStats, true, { viewMode: 'actual', actualStats: null });
  assert.match(actualEmptyHtml, /发送一轮对话后可查看上轮实际构成/);

  const actualStats = buildActualPromptBreakdown({
    messages: [
      { role: 'system', name: 'world_info', content: 'lore' },
      { role: 'user', content: 'hi' },
    ],
    replyText: 'hello back',
    counter,
  });
  assert.equal(actualStats.isActual, true);
  assert.ok(actualStats.replyTokens > 0);

  const staticHtml = renderTokenCardContent(asyncStats, { mode: 'static', wbExpanded: false });
  assert.match(staticHtml, /已收录 2 本世界书 · 启用 4 条/);

  // Raw SillyTavern entries using `disable` flag + pure green-light book + empty entry exclusion
  const rawWb = collectWorldbookTokensSplit([
    { uid: 1, disable: false, constant: false, content: '触发条目A' },
    { uid: 2, disable: false, constant: false, content: '触发条目B' },
    { uid: 3, disable: true, constant: true, content: '已禁用' },
    { uid: 4, disable: false, constant: false, content: '   ' },
  ]);
  assert.equal(rawWb.constantEntryCount, 0);
  assert.equal(rawWb.greenEntryCount, 2);
  assert.match(rawWb.greenText, /触发条目A/);
  assert.match(rawWb.greenText, /触发条目B/);
  assert.doesNotMatch(rawWb.greenText, /已禁用/);

  const statusStats = computeTokenBreakdown({
    worldbooks: [
      { name: 'PendingBook', displayName: '加载书', role: 'primary', constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status: 'loading' },
      { name: 'BrokenBook', displayName: '缺失书', role: 'additional', constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status: 'unreadable' },
      { name: 'GreenOnly', displayName: '方祁洛', role: 'primary', constantText: '', greenText: rawWb.greenText, constantCount: 0, greenCount: rawWb.greenEntryCount, totalEntries: 2, status: 'ready' },
    ],
    mountedBookCount: 3,
    includeChat: false,
  });
  const statusHtml = renderTokenMicroBar(statusStats, true, { viewMode: 'estimate', wbExpanded: true });
  assert.match(statusHtml, /统计中…/);
  assert.match(statusHtml, /无法读取/);
  assert.match(statusHtml, /常驻 0 \/ 按词 2/);

  // Guard P0 viewingPresetName fix & elToolbar try/catch
  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
  assert.match(toolbarSrc, /import\s*\{[\s\S]*?viewingPresetName[\s\S]*?\}\s*from\s*'\.\/tabs\.js'/);
  assert.match(idxSrc, /function syncPresetViewData\(\)\s*\{\s*const liveLoaded = Host\.getLoadedPresetName\(\)/);
  assert.match(toolbarSrc, /shell\.elToolbar\.addEventListener\('click', async ev => \{\s*try \{/);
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
