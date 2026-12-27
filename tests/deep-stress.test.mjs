import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sanitizeStore,inspectSnapshotHealth,markStoreOnWorldbookDeleted,buildHomeSnapshotManifestItems} from '../core.js';
import {MAX_HISTORY_ENTRIES,pushHistoryEntry,sanitizeHistoryStack} from '../timelines.js';

const api=readFileSync(new URL('../api.js',import.meta.url),'utf8');
const books=Array.from({length:1000},(_,i)=>'Book'+i);
const rules=Object.fromEntries(Array.from({length:500},(_,i)=>['rule'+i,true]));
const history=Array.from({length:100},(_,i)=>({id:String(i),state:{kind:'quick-snapshot',globalBooks:books}}));

test('malformed store and legacy split scopes degrade without accidental bindings',()=>{
  for (const raw of [null,undefined,{},[],{snapshots:[null,{},false],historyStack:[null,{id:'a',state:1}]}]) {
    const store=sanitizeStore(raw);
    assert.deepEqual(store.snapshots,[]);
    assert.deepEqual(store.historyStack,[]);
  }
  const legacy=sanitizeStore({snapshots:[{name:'old',themeName:'blue',worldbooks:{global:3,entries:{lost:null}}}]});
  assert.equal(legacy.snapshots[0].theme,'blue');
  assert.deepEqual(inspectSnapshotHealth({scope:{charWorldbooks:true},worldbooks:{char:{primary:'missing'}}},null).missingWorldbooks,['missing']);
  assert.equal(markStoreOnWorldbookDeleted({snapshots:{}},books).changed,false);
});

test('500 snapshots each with 1000 books and 500 regex flags, including mass deletion',()=>{
  const raw={historyStack:history,snapshots:Array.from({length:500},(_,i)=>({
    id:String(i),name:'plan'+i,scope:{worldbooks:true,regex:true},worldbooks:{global:books},regex:{global:rules},
  }))};
  const startHeap=process.memoryUsage().heapUsed;
  const t=performance.now();
  const store=sanitizeStore(raw);
  const clean=performance.now();
  assert.equal(store.snapshots.length,500);
  for(const snap of store.snapshots) {
    const {items}=buildHomeSnapshotManifestItems(snap);
    assert.deepEqual(items.map(i=>i.label),['1000 本书','500 正则']);
  }
  const badges=performance.now();
  assert.equal(markStoreOnWorldbookDeleted(store,books).affectedSnapshots,500);
  const end=performance.now();
  const heapMiB=(process.memoryUsage().heapUsed-startHeap)/2**20;
  assert.equal(store.snapshots[499].worldbooks.deletedBooks.length,1000);
  assert.ok(end-t<5000);
  assert.ok(heapMiB<256);
  console.log({sanitizeMs:clean-t,manifestMs:badges-clean,deleteMs:end-badges,totalMs:end-t,heapMiB});
});

test('global book diff and marking read at most linear list elements',()=>{
  const diff=new Function('Host',api.slice(api.indexOf('export function diffSnapshotGlobalBooks'),api.indexOf('export function resolveGlobalBooksMode')).replace('export ','')+';return diffSnapshotGlobalBooks;')({
    listWorldbooks:()=>books,getGlobalWorldbooks:()=>books.slice(0,500),
  });
  const t=performance.now();
  for(let i=0;i<100;i++) assert.equal(diff({worldbooks:{global:books}}).missing.length,500);
  console.log('100 diffs ms',performance.now()-t);
  for(const n of [250,500,1000]) {
    let reads=0;
    const global=new Proxy(books.slice(0,n),{get(list,key){if(typeof key==='string' && /^\d+$/.test(key))reads++;return list[key];}});
    markStoreOnWorldbookDeleted({snapshots:[{worldbooks:{global}}]},books);
    assert.ok(reads<=2*n);
    console.log({n,reads});
  }
});

test('100 imported records use the configured cap and 50 identical large pushes remain one',()=>{
  const t=performance.now();
  assert.equal(sanitizeHistoryStack(history).length,MAX_HISTORY_ENTRIES);
  let stack=[];
  for(let i=0;i<50;i++) stack=pushHistoryEntry(stack,{id:String(i),state:{kind:'quick-snapshot',globalBooks:[...books],prompts:{...rules}}});
  assert.equal(stack.length,1);
  const elapsed=performance.now()-t;
  assert.ok(elapsed<1000);
  console.log('history ms',elapsed);
});

test('500 regex changes require one host save and no writes on replay',async()=>{
  let saves=0;
  const scripts=Object.keys(rules).map(id=>({id,disabled:true}));
  const engine={SCRIPT_TYPES:{GLOBAL:0},getScriptsByType:()=>scripts,saveScriptsByType:async()=>{saves++;}};
  const batch=new Function('ensureRegexEngine','isRegexModuleEnabled','return ({'+api.slice(api.indexOf('  async batchToggleRegexes('),api.indexOf('  // --- API / Connection Profiles'))+'}).batchToggleRegexes;')(async()=>engine,()=>true);
  const t=performance.now();
  assert.equal((await batch('global',rules)).changed,500);
  assert.equal((await batch('global',rules)).changed,0);
  assert.equal(saves,1);
  console.log('regex ms',performance.now()-t);
});
