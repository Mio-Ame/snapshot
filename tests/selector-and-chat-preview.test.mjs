import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  cleanChatDisplayName,
  cleanChatSnippetText,
  extractChatPreviewData,
  parseChatMessagesPayload,
} from '../chat-preview.js';
import {
  buildCharacterSelectorItems,
  buildPersonaSelectorItems,
  buildPresetSelectorItems,
  buildSnapshotSelectorItems,
  buildWorldbookSelectorItems,
  filterSelectorItems,
} from '../selector-model.js';
import { findCharacterByAvatarOrId, resolveSnapshotRegexDisplay, sanitizeStore } from '../core.js';

test('chat-preview cleans .jsonl suffix, strips hidden/thinking/status blocks, and extracts opening + recent messages', () => {
  assert.equal(cleanChatDisplayName('江敛之 - 2026-12-01.jsonl'), '江敛之 - 2026-12-01');
  assert.equal(cleanChatDisplayName('  demo.JSONL  '), 'demo');

  const noisy = `
    <!-- hidden prompt note -->
    <think>我需要先分析一下角色语气和心理活动</think>
    <cot>内部推理内容</cot>
    <bbs_start>论坛模块</bbs_start>
    <status_bar>HP: 100 | Mood: Calm</status_bar>
    <UpdateVariable>mood = happy</UpdateVariable>
    <content>雨停之后，他把伞轻轻收拢在门口。</content>
  `;
  const cleaned = cleanChatSnippetText(noisy);
  assert.equal(cleaned, '雨停之后，他把伞轻轻收拢在门口。');
  assert.doesNotMatch(cleaned, /think|cot|bbs|status|UpdateVariable|<!--|content/);

  const preview = extractChatPreviewData([
    { user_name: 'Alice', character_name: '江敛之' },
    { is_system: true, mes: '系统提示不应出现' },
    { is_user: false, name: '江敛之', mes: '<think>思考</think>窗外的风有点凉。' },
    { is_user: true, name: 'Alice', mes: '嗯，我给你倒杯热茶。' },
    { is_user: false, name: '江敛之', mes: '<status>好感+1</status>谢谢，刚好有点渴。' },
    { is_user: true, name: 'Alice', mes: '坐吧，我们聊聊今天的计划。' },
  ], { charName: '江敛之', userName: 'Alice' });

  assert.equal(preview.totalMessages, 4);
  assert.equal(preview.opening.speaker, '江敛之');
  assert.equal(preview.opening.isUser, false);
  assert.equal(preview.opening.text, '窗外的风有点凉。');
  assert.equal(preview.recent.length, 3);
  assert.deepEqual(
    preview.recent.map(m => [m.speaker, m.isUser, m.text]),
    [
      ['Alice', true, '嗯，我给你倒杯热茶。'],
      ['江敛之', false, '谢谢，刚好有点渴。'],
      ['Alice', true, '坐吧，我们聊聊今天的计划。'],
    ],
  );

  // Multi-format payload parsing: { chat }, { messages }, JSONL string, and invalid input
  const sampleMsgs = [
    { user_name: 'Alice', character_name: '江敛之' },
    { is_user: false, name: '江敛之', mes: '你好，欢迎回来。' },
    { is_user: true, name: 'Alice', mes: '我回来了。' },
  ];
  assert.equal(parseChatMessagesPayload({ chat: sampleMsgs }).length, 3);
  assert.equal(parseChatMessagesPayload({ messages: sampleMsgs }).length, 3);
  assert.equal(extractChatPreviewData({ chat: sampleMsgs }).totalMessages, 2);
  assert.equal(extractChatPreviewData({ messages: sampleMsgs }).totalMessages, 2);
  const jsonl = sampleMsgs.map(m => JSON.stringify(m)).join('\n');
  const fromJsonl = extractChatPreviewData(jsonl, { charName: '江敛之', userName: 'Alice' });
  assert.equal(fromJsonl.totalMessages, 2);
  assert.equal(fromJsonl.opening.text, '你好，欢迎回来。');
  assert.equal(fromJsonl.recent[0].text, '我回来了。');
  assert.equal(extractChatPreviewData(JSON.stringify({ chat: sampleMsgs })).totalMessages, 2);
  assert.deepEqual(parseChatMessagesPayload(''), []);
  assert.deepEqual(parseChatMessagesPayload(null), []);
});

test('selector-model disambiguates duplicate character names and filters by synced tags and query', () => {
  const items = buildCharacterSelectorItems(
    [
      { id: 'c1', name: '江敛之', avatar: 'jiang_modern.png', primaryWorldbook: '现代线设定', fileName: 'jiang_modern' },
      { id: 'c2', name: '江敛之', avatar: 'jiang_ancient.png', primaryWorldbook: '古代权谋线', fileName: 'jiang_ancient' },
      { id: 'c3', name: '沈清河', avatar: 'shen.png', primaryWorldbook: '沈家档案', fileName: 'shen' },
    ],
    {
      c1: { tags: ['现代'], series: '江敛之系列' },
      c2: { tags: ['古代'], versionLabel: 'v2', note: '权谋重制' },
      c3: { tags: [] },
    },
    {
      activeCharId: 'c1',
      bindings: { characters: { c2: 'snap-1' } },
      snapshots: [{ id: 'snap-1', name: '默认档' }],
      extraSources: new Map([['legacy-id', '旧版江敛之']]),
    },
  );

  // Deleted legacy source prepended with 已失效 badge
  assert.equal(items[0].id, 'legacy-id');
  assert.equal(items[0].deleted, true);
  assert.ok(items[0].badges.some(b => b.label === '酒馆已删除'));

  const c1 = items.find(i => i.id === 'c1');
  const c2 = items.find(i => i.id === 'c2');
  assert.equal(c1.isDuplicateName, true);
  assert.match(c1.subtitle, /现代线设定/);
  assert.ok(c1.badges.some(b => b.label === '当前对话'));
  assert.match(c2.subtitle, /权谋重制/);
  assert.ok(c2.badges.some(b => b.label === 'v2'));

  assert.deepEqual(filterSelectorItems(items, { tag: '古代' }).map(i => i.id), ['c2']);
  assert.deepEqual(filterSelectorItems(items, { query: '现代线' }).map(i => i.id), ['c1']);
  assert.deepEqual(filterSelectorItems(items, { tag: '__ungrouped__' }).map(i => i.id), ['legacy-id', 'c3']);

  const personas = buildPersonaSelectorItems(
    [{ avatar_id: 'u1.png', name: '林晚', description: '喜欢雨天', lorebook: '林晚设定', isDefault: true }],
    { 'u1.png': { tags: ['现代'] } },
    { activePersonaId: 'u1.png' },
  );
  assert.equal(personas[0].isActive, true);
  assert.match(personas[0].subtitle, /林晚设定/);

  const presets = buildPresetSelectorItems(['默认预设', '长夜'], {
    loadedPresetName: '长夜',
    extraSources: new Map([['已删预设', '已删预设']]),
  });
  assert.equal(presets[0].deleted, true);
  assert.equal(presets.find(p => p.id === '长夜').isActive, true);

  const wbs = buildWorldbookSelectorItems(['raw_book', 'global_book'], {
    charNameMap: new Map([['raw_book', ['江敛之']]]),
    mountedSet: new Set(['raw_book']),
    globalSet: new Set(['global_book']),
  });
  assert.equal(wbs[0].name, '江敛之');
  assert.equal(wbs[0].subtitle, 'raw_book');
  assert.equal(wbs[1].name, 'global_book');

  const snaps = buildSnapshotSelectorItems([{ id: 's1', name: '现代日常', group: '现代', note: '测试', updatedAt: 1700000000000 }]);
  assert.equal(snaps[0].groupLabel, '现代');
  assert.equal(snaps[0].filterTags[0], '现代');
  assert.deepEqual(snaps[0].tags, []);
});

test('core preserves snap.regex.names and resolves readable regex script names with deleted fallback', () => {
  const store = sanitizeStore({
    snapshots: [{
      id: 's1',
      name: '测试快照',
      regex: {
        global: { 'uuid-1': true, 'uuid-2': false, 'uuid-3': true },
        character: {},
        preset: {},
        names: {
          global: { 'uuid-1': '旧中文名1', 'uuid-2': '已删中文名2' },
        },
      },
    }],
  });
  assert.equal(store.snapshots[0].regex.names.global['uuid-2'], '已删中文名2');

  const liveMap = new Map([['uuid-1', '实时中文名1']]);
  assert.deepEqual(
    resolveSnapshotRegexDisplay('uuid-1', liveMap, store.snapshots[0].regex.names.global),
    { name: '实时中文名1', deleted: false },
  );
  assert.deepEqual(
    resolveSnapshotRegexDisplay('uuid-2', liveMap, store.snapshots[0].regex.names.global),
    { name: '已删中文名2', deleted: true, fallbackId: 'uuid-2' },
  );
  const missing = resolveSnapshotRegexDisplay('uuid-3', liveMap, store.snapshots[0].regex.names.global);
  assert.equal(missing.name, '未命名正则');
  assert.equal(missing.deleted, true);

  // When catalog is unconfirmed (null), cached name must NOT be falsely marked deleted.
  const unconfirmed = resolveSnapshotRegexDisplay('uuid-2', null, store.snapshots[0].regex.names.global);
  assert.equal(unconfirmed.name, '已删中文名2');
  assert.equal(unconfirmed.deleted, false);

  // When script exists in liveMap with empty name, it must NOT be falsely marked deleted.
  const emptyNamedLive = resolveSnapshotRegexDisplay('uuid-empty', new Map([['uuid-empty', '']]), {});
  assert.equal(emptyNamedLive.name, '未命名正则');
  assert.equal(emptyNamedLive.deleted, false);
});

test('UI guards: brand header, streamlined picker, zero long-list native selects, zero 免进聊天, zero #1d1d1f', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const pickerSrc = readFileSync(new URL('../worldbook-picker.js', import.meta.url), 'utf8');
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const cardTabsSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  const peSrc = readFileSync(new URL('../persona-editor-subpage.js', import.meta.url), 'utf8');
  const baseStyle = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
  const cardStyle = readFileSync(new URL('../drawer-card-style.js', import.meta.url), 'utf8');
  const ctrlStyle = readFileSync(new URL('../drawer-control-style.js', import.meta.url), 'utf8');

  // Brand header: [cat] Curio italic serif masthead (no Chinese 时匣, no old square hourglass)
  assert.doesNotMatch(tabsSrc, /ICONS\.brand/);
  assert.doesNotMatch(tabsSrc, /snap-brand-name">时匣/);
  assert.match(tabsSrc, /snap-header-cat[\s\S]*?snap-brand-en">Curio/);
  assert.match(tabsSrc, /applyBrandIconToUi/);

  // Streamlined worldbook picker: no mode toggle row, no bottom close button
  assert.doesNotMatch(pickerSrc, /snap-bp-mode/);
  assert.doesNotMatch(pickerSrc, /按角色名显示/);
  assert.match(pickerSrc, /shell\.elSubFoot\.hidden = true/);

  // Bind snapshot renamed & cleaned
  assert.doesNotMatch(subpagesSrc, /免进聊天/);
  assert.match(subpagesSrc, /绑定到聊天档/);
  assert.match(subpagesSrc, /data-bind-chat-preview=/);
  assert.match(subpagesSrc, /buildSnapshotRegexRows/);
  const snapshotRegexSrc = readFileSync(new URL('../snapshot-regex.js', import.meta.url), 'utf8');
  assert.match(snapshotRegexSrc, /resolveSnapshotRegexDisplay/);

  // Unified Glass Selector replaces long-list native <select> dropdowns
  assert.doesNotMatch(vmSrc, /<select/);
  assert.doesNotMatch(cardTabsSrc, /<select/);
  const presetFn = tabsSrc.match(/export function renderPresetTab[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(presetFn, /<select/);
  const bindFn = subpagesSrc.match(/export function renderBindSnapshotSubpage[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(bindFn, /<select/);
  const auditFn = subpagesSrc.match(/export function renderMissingAuditSubpage[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(auditFn, /<select/);
  assert.doesNotMatch(peSrc, /<select[^>]+id="snap-pe-lorebook"/);

  // Zero solid pure-black #1d1d1f buttons anywhere in style modules
  assert.doesNotMatch(baseStyle + cardStyle + ctrlStyle, /#1d1d1f/i);
});

test('findCharacterByAvatarOrId matches exact avatar, id, and case-insensitive .png stem', () => {
  const chars = [
    { id: 'c1', name: '江敛之', avatar: 'Jiang_Modern.png' },
    { id: 'char-2', name: '沈清河', avatar: 'shen.PNG' },
  ];
  assert.equal(findCharacterByAvatarOrId(chars, 'Jiang_Modern.png')?.id, 'c1');
  assert.equal(findCharacterByAvatarOrId(chars, 'char-2')?.name, '沈清河');
  assert.equal(findCharacterByAvatarOrId(chars, 'jiang_modern')?.id, 'c1');
  assert.equal(findCharacterByAvatarOrId(chars, 'SHEN.png')?.id, 'char-2');
  assert.equal(findCharacterByAvatarOrId(chars, 'missing.png'), null);
  assert.equal(findCharacterByAvatarOrId(chars, ''), null);
  assert.equal(findCharacterByAvatarOrId(null, 'c1'), null);
});
