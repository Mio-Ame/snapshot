import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  clearThemeMgrCache,
  detectThemeMgrConflict,
  filterAndPaginateThemes,
  isThemeMgrInstalled,
  loadThemeMgrData,
  normalizeThemeMgrData,
} from '../theme-mgr-bridge.js';
import {
  assignCharacterBinding,
  assignChatBinding,
  getBoundTargetsForSnapshot,
  resolveBindingForContext,
} from '../core.js';

test('theme-mgr presence guard performs zero network or IDB calls when uninstalled', async () => {
  clearThemeMgrCache();
  assert.equal(isThemeMgrInstalled({ win: {}, doc: { querySelector: () => null } }), false);
  assert.equal(isThemeMgrInstalled({ win: { ThemeMgrModules: {} }, doc: null }), true);
  assert.equal(isThemeMgrInstalled({ win: {}, doc: { querySelector: s => (s === '#theme-mgr-ext-btn' ? {} : null) } }), true);

  let fetchCalled = 0;
  let idbCalled = 0;
  const origFetch = globalThis.fetch;
  const origIdb = globalThis.indexedDB;
  globalThis.fetch = async () => { fetchCalled += 1; return { ok: true, json: async () => ({}) }; };
  globalThis.indexedDB = { open: () => { idbCalled += 1; } };
  try {
    const res = await loadThemeMgrData({ force: true });
    assert.equal(res, null);
    assert.equal(fetchCalled, 0);
    assert.equal(idbCalled, 0);
  } finally {
    globalThis.fetch = origFetch;
    globalThis.indexedDB = origIdb;
  }
});

test('normalizeThemeMgrData, filterAndPaginateThemes, and detectThemeMgrConflict', () => {
  const norm = normalizeThemeMgrData({
    main: {
      categories: ['古风', '极简'],
      themeMeta: {
        '霜白': {
          category: '极简',
          tags: ['浅色', '清透'],
          starred: true,
          thumbData: 'data:image/png;base64,AAA',
          backgroundName: 'snow.png',
          author: 'Mio',
          description: 'clean white',
        },
        '暗夜': {
          category: '深色',
          tags: ['护眼'],
          starred: false,
          imageData: '/api/plugins/theme-manager/images/night.webp',
          backgroundName: '',
          author: 'Ame',
        },
        '不安全': {
          category: '其他',
          thumbData: 'javascript:alert(1)',
        },
      },
      characterBindings: { 'c1.png': '暗夜' },
      chatBindings: { 'chat_1': '霜白' },
    },
  });

  assert.deepEqual(norm.categories, ['古风', '极简', '深色', '其他']);
  assert.equal(norm.themeMeta['霜白'].thumbData, 'data:image/png;base64,AAA');
  assert.equal(norm.themeMeta['暗夜'].thumbData, '/api/plugins/theme-manager/images/night.webp');
  assert.equal(norm.themeMeta['不安全'].thumbData, '');

  const allThemes = ['霜白', '暗夜', '不安全', ...Array.from({ length: 25 }, (_, i) => `主题${i}`)];
  const p1 = filterAndPaginateThemes(allThemes, norm.themeMeta, { page: 1, pageSize: 24 });
  assert.equal(p1.items.length, 24);
  assert.equal(p1.totalPages, 2);

  const starred = filterAndPaginateThemes(allThemes, norm.themeMeta, { category: '__starred__' });
  assert.deepEqual(starred.items.map(i => i.name), ['霜白']);

  const byTag = filterAndPaginateThemes(allThemes, norm.themeMeta, { query: '护眼' });
  assert.deepEqual(byTag.items.map(i => i.name), ['暗夜']);

  const byAuthor = filterAndPaginateThemes(allThemes, norm.themeMeta, { query: 'mio' });
  assert.deepEqual(byAuthor.items.map(i => i.name), ['霜白']);

  // Chat binding takes priority over char binding for conflict detection
  assert.deepEqual(
    detectThemeMgrConflict(norm, { snapTheme: '暗夜', charId: 'c1.png', chatId: 'chat_1' }),
    { scope: 'chat', boundTheme: '霜白' },
  );
  assert.deepEqual(
    detectThemeMgrConflict(norm, { snapTheme: '霜白', charId: 'c1.png', chatId: 'other_chat' }),
    { scope: 'character', boundTheme: '暗夜' },
  );
  assert.equal(
    detectThemeMgrConflict(norm, { snapTheme: '暗夜', charId: 'c1.png', chatId: '' }),
    null,
  );
});

test('multi-character and multi-chat bindings preserve reverse uniqueness and chat > char priority', () => {
  const snapshots = [
    { id: 's1', name: '方案一' },
    { id: 's2', name: '方案二' },
  ];
  const bindings = { characters: {}, chats: {}, chatChars: {} };

  // Bind 2 chars and 2 chats to s1
  assert.equal(assignCharacterBinding(bindings, 'c1.png', 's1', snapshots).replaced, false);
  assert.equal(assignCharacterBinding(bindings, 'c2.png', 's1', snapshots).replaced, false);
  assert.equal(assignChatBinding(bindings, 'ch1.jsonl', 's1', 'c1.png', snapshots).replaced, false);
  assert.equal(assignChatBinding(bindings, 'ch2.jsonl', 's1', 'c2.png', snapshots).replaced, false);

  const t1 = getBoundTargetsForSnapshot(bindings, 's1');
  assert.deepEqual(t1.boundChars.sort(), ['c1.png', 'c2.png']);
  assert.deepEqual(t1.boundChats.sort(), ['ch1.jsonl', 'ch2.jsonl']);

  // Re-bind ch1 to s2 -> s1 loses ch1, returns replaced=true with prevSnapshotName='方案一'
  const repChat = assignChatBinding(bindings, 'ch1.jsonl', 's2', 'c1.png', snapshots);
  assert.equal(repChat.replaced, true);
  assert.equal(repChat.prevSnapshotName, '方案一');
  assert.equal(bindings.chats['ch1.jsonl'], 's2');
  assert.deepEqual(getBoundTargetsForSnapshot(bindings, 's1').boundChats, ['ch2.jsonl']);

  // Priority: chat binding (s2) > character binding (s1)
  assert.deepEqual(resolveBindingForContext(bindings, 'ch1.jsonl', 'c1.png'), {
    snapshotId: 's2',
    source: 'chat',
  });
  assert.deepEqual(resolveBindingForContext(bindings, 'unbound.jsonl', 'c1.png'), {
    snapshotId: 's1',
    source: 'character',
  });

  // Unbind c2 from s1
  assignCharacterBinding(bindings, 'c2.png', '', snapshots);
  assert.deepEqual(getBoundTargetsForSnapshot(bindings, 's1').boundChars, ['c1.png']);
});

test('theme picker hides all theme-mgr UI when uninstalled and uses lazy paginated thumbnails when installed', () => {
  const tpSrc = readFileSync(new URL('../theme-picker.js', import.meta.url), 'utf8');
  const b6Src = readFileSync(new URL('../batch6-picker-helpers.js', import.meta.url), 'utf8');
  assert.match(tpSrc + b6Src, /loading="lazy"/);
  assert.match(tpSrc, /THEME_PICKER_PAGE_SIZE = 24/);
  assert.match(tpSrc, /isThemeMgr \? '<button[^>]*>美化管理<\/button>' : ''/);
  assert.match(tpSrc, /同步使用该主题绑定的背景「/);
  assert.match(tpSrc, /compositionstart/);

  const bridgeSrc = readFileSync(new URL('../theme-mgr-bridge.js', import.meta.url), 'utf8');
  assert.match(bridgeSrc, /\/api\/plugins\/theme-manager\/data/);
  assert.match(bridgeSrc, /FETCH_TIMEOUT_MS = 1500/);
  assert.match(bridgeSrc, /theme_mgr_db/);
  assert.match(bridgeSrc, /transaction\('data', 'readonly'\)/);
  assert.match(bridgeSrc, /abort\?\.\(\)/);
});
