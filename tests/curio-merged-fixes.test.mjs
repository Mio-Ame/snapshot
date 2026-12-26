import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEmptyStore, sanitizeStore, assignChatBinding } from '../core.js';
import { paginateList, renderPaginationBar } from '../pagination.js';
import { collectPresetTokensText, computeTokenBreakdown } from '../token-stats.js';
import { renderTokenMicroBar, renderTokenCardContent } from '../dashboard.js';
import { extractHelperScriptsFromSettings, applyHelperScriptStatesToList } from '../tavern-helper-scripts.js';
import { extractChatPreviewData } from '../chat-preview.js';
import { pushHistoryEntry } from '../timelines.js';

const src = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('User page size is independent, including five-item pages', () => {
  const store = createEmptyStore();
  assert.equal(store.settings.userPageSize, 10);
  store.settings.pageSize = 50;
  store.settings.userPageSize = 5;
  const clean = sanitizeStore(store);
  assert.equal(clean.settings.pageSize, 50);
  assert.equal(clean.settings.userPageSize, 5);
  const page = paginateList(Array.from({length: 8}, (_, i) => i), 2, 5);
  assert.deepEqual(page.items, [5, 6, 7]);
  assert.match(renderPaginationBar({page: 2, totalItems: 8, totalPages: 2, pageSize: 5, showPageSize: true}), /5/);
  assert.match(src('index.js'), /state\.store\.settings\.userPageSize = nextSize/);
});

test('Token estimates omit comment macros and disabled preset groups', () => {
  const prompts = [
    {id:'a', enabled:true, content:'Alpha {{// omit me }}Beta'},
    {id:'b', enabled:true, content:'Disabled group'},
  ];
  assert.equal(collectPresetTokensText(prompts, {
    groupsById:{g:{enabled:false}}, promptGroupMap:{b:'g'},
  }), 'Alpha Beta');
});

test('Live token card shows interactive entry rows, escapes names, and restricts preview to 30', () => {
  const entries = Array.from({length:32}, (_, uid) => ({uid, enabled:true, name:'<entry '+uid+'>', content:'a long entry', constant:true}));
  entries.push({uid:99, enabled:false, name:'hidden', content:'hidden'});
  const name = 'Book & test';
  const stats = computeTokenBreakdown({worldbooks:[{name, role:'global', constantText:'a long entry '.repeat(32), constantCount:32, totalEntries:33}], mountedBookCount:1});
  const opts = {wbExpanded:true, expandedTokenBooks:new Set([name]), bookEntriesMap:new Map([[name, entries]])};
  const html = renderTokenMicroBar(stats, true, opts);
  assert.equal((html.match(/data-token-entry-toggle=/g)||[]).length,30);
  assert.match(html, /data-token-book-unmount="Book &amp; test"/);
  assert.match(html, /&lt;entry/);
  assert.doesNotMatch(html, /data-uid="99"/);
  assert.match(html, /展开剩余 2 条/);
  assert.equal((renderTokenMicroBar(stats,true,{...opts,tokenShowAllEntries:new Set([name])}).match(/data-token-entry-toggle=/g)||[]).length,32);
  assert.doesNotMatch(renderTokenCardContent(stats,opts), /data-token-entry-toggle|data-token-book-unmount/);
});

test('Both helper containers and folder value/items formats can capture and restore without script bodies', () => {
  const a = {id:'a',enabled:true,source:'secret script'};
  const b = {id:'b',disabled:false};
  const folders = [{type:'folder',name:'one',value:[a]},{type:'folder',name:'two',items:[b]}];
  const ext = {tavern_helper:{scripts:folders},'JS-Slash-Runner':{scripts:[{id:'c',enabled:true}]}};
  const {global} = extractHelperScriptsFromSettings(ext);
  assert.deepEqual(global.map(s=>s.id),['a','b','c']);
  assert.equal(global[0].source,undefined);
  assert.equal(applyHelperScriptStatesToList(folders,{a:false,b:false}),2);
  assert.equal(a.enabled,false);
  assert.equal(b.disabled,true);
});

test('Chat floor is preserved and duplicate history checkpoints do not consume undo slots', () => {
  const msgs=Array.from({length:6},(_,i)=>({name:'speaker',mes:'message '+i}));
  const preview=extractChatPreviewData(msgs);
  assert.equal(preview.opening.floor,1);
  assert.deepEqual(preview.recent.map(m=>m.floor),[4,5,6]);
  const stack=pushHistoryEntry([],{id:'1',label:'before',state:{a:1}});
  assert.equal(pushHistoryEntry(stack,{id:'2',label:'before',state:{a:1}}).length,1);
  assert.equal(pushHistoryEntry(stack,{id:'3',label:'before',state:{a:2}}).length,2);
});

test('Quick-switch binding uses canonical chat key and actual callback; toolbar services supplied', () => {
  const store=createEmptyStore();
  assignChatBinding(store.bindings,'chat','snap','char');
  assert.equal(store.bindings.chats.chat,'snap');
  assert.match(src('quick-switcher.js'), /bindings\?\.chats\?\.\[state\.chatId\]/);
  assert.match(src('quick-switcher.js'), /await onBindSnapshot\?\.\(bindBtn\.dataset\.qsBindSnap/);
  const index=src('index.js');
  assert.match(index,/onBindSnapshot: \(snapId, scope\)/);
  const services=index.slice(index.indexOf('bindDrawerToolbarEvents(shell, state, {'));
  assert.match(services,/scheduleLiveTokenStats,\s*setCachedBookEntries,/);
  assert.doesNotMatch(src('drawer-toolbar-actions.js'),/const ok = await Host\.toggleWorldbookEntry/);
  assert.match(src('api.js'),/store\.activeSnapshotId = failedSteps\.length === 0/);
});
