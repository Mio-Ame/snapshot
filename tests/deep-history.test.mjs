import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHomeSnapshotManifestItems } from '../core.js';
import { computeQuickSwitcherPosition } from '../quick-switcher-model.js';
import { pushHistoryEntry } from '../timelines.js';

test('manifest counts current and legacy mount names once even without entry maps', () => {
  const worldbooks = { global:['A'], globalBooks:['A'], char:{ primary:'B', additional:['C'] }, chat:'D', persona:{book:'E'} };
  assert.equal(buildHomeSnapshotManifestItems({scope:{worldbooks:true},worldbooks}).items[0].label, '5 本书');
});

test('invalid mobile anchor cannot poison placement', () => {
  const pos = computeQuickSwitcherPosition({viewport:{width:320,height:400},anchorRect:{top:NaN}});
  assert.ok(Number.isFinite(pos.top));
});

test('browser-normalized SVG stays intact and external edits are repaired', () => {
  const src = readFileSync(new URL('../native-tavern-ui.js', import.meta.url),'utf8');
  const set = new Function('escapeHtml','NATIVE_CHEVRON_DOWN_SVG',src.slice(src.indexOf('function setTriggerContent'),src.indexOf('function findUserPaginationContainer'))+';return setTriggerContent;')(String,'<svg><path/></svg>');
  let html='', writes=0;
  const btn={get innerHTML(){return html;},set innerHTML(value){writes++;html=value.replace('<path/>','<path></path>');}};
  set(btn,'分组'); set(btn,'分组');
  assert.equal(writes,1);
  html=''; set(btn,'分组'); assert.equal(writes,2);
});

const src = readFileSync(new URL('../api.js',import.meta.url),'utf8');
export function historyApi(backup = async () => true, host = {}) {
  return new Function('pushSnapshotHistoryBackup','persistStore','Host','restoreWorldbookEntryMaps',
    src.slice(src.indexOf('function isRestorableState')).replaceAll('export ','') +
    ';return {restoreHistoryEntryById,restoreLastHistoryEntryLive,clearHistoryStack,deleteHistoryEntry};')(backup,()=>{},host,async()=>{});
}
test('empty, invalid, deleted source, repeated jump and final undo', async () => {
  const api = historyApi();
  const store={snapshots:[], historyStack:[]};
  assert.equal((await api.restoreLastHistoryEntryLive(store)).ok,false);
  assert.equal(api.deleteHistoryEntry(store,'gone'),false);
  store.historyStack=[{id:'bad',state:{kind:'unknown'}}];
  assert.equal((await api.restoreLastHistoryEntryLive(store)).ok,false);
  assert.equal(store.historyStack.length,1);
  const state={kind:'quick-snapshot',worldbooks:{}};
  store.historyStack=pushHistoryEntry([], {id:'a',state,fromSnapshotId:'old'});
  store.historyStack=pushHistoryEntry(store.historyStack,{state,fromSnapshotId:'deleted'});
  assert.equal(store.historyStack[0].fromSnapshotId,'deleted');
  for(let i=0;i<2;i++) {
    assert.ok((await api.restoreHistoryEntryById(store,'a')).ok);
    assert.equal(store.activeSnapshotId,'');
    assert.equal(store.historyStack.length,1);
  }
  assert.ok((await api.restoreLastHistoryEntryLive(store)).ok);
  assert.deepEqual(store.historyStack,[]);
});

test('missing host resources block restore before backup or mutations',async()=>{
  const api=historyApi(()=>assert.fail('backup started'),{
    listWorldbooks:()=>[],getLoadedPresetName:()=>'new',listPresets:()=>['new'],
  });
  for (const state of [{kind:'quick-snapshot',globalBooks:['old']},{kind:'preset-local-scheme',presetName:'old',prompts:{}}]) {
    const store={historyStack:[{id:'x',state}]};
    const result=await api.restoreHistoryEntryById(store,'x');
    assert.equal(result.ok,false);
    assert.match(result.message,/old/);
    assert.equal(store.historyStack.length,1);
  }
});

test('50 concurrent restores execute once, preserve full-stack target on error, unlock and allow clear',async()=>{
  let writes=0;
  const host={listWorldbooks:()=>['A'],batchToggleWorldbookEntries:async()=>{writes++;throw Error('offline');}};
  const api=historyApi(async store=>{
    store.historyStack=pushHistoryEntry(store.historyStack,{id:'backup',state:{kind:'quick-snapshot',worldbooks:{}}});
    return true;
  },host);
  const store={historyStack:Array.from({length:8},(_,i)=>({id:String(i),state:{kind:'worldbook-toggles',bookName:'A',entries:{1:true}}}))};
  const t=performance.now();
  const pending=Array.from({length:50},()=>api.restoreHistoryEntryById(store,'7'));
  assert.equal(api.clearHistoryStack(store),false);
  assert.equal(api.deleteHistoryEntry(store,'7'),false);
  const results=await Promise.allSettled(pending);
  assert.equal(results.filter(r=>r.value?.busy).length,49);
  assert.equal(results[0].reason.message,'offline');
  assert.equal(writes,1);
  assert.equal(store.historyStack.at(-1).id,'7');
  assert.ok(api.clearHistoryStack(store));
  assert.deepEqual(store.historyStack,[]);
  console.log('50 restores ms',performance.now()-t);
});

test('capture and history restore exclude each other even when capture fails',async()=>{
  const factory=new Function('captureUnlocked','readCurrentCharInfo','readCurrentChatId','restoreHistoryEntryUnlocked',
    src.slice(src.indexOf('export async function captureLiveSnapshot'),src.indexOf('async function captureUnlocked')).replaceAll('export ','')+
    src.slice(src.indexOf('let historyRestoreInFlight'),src.indexOf('async function restoreHistoryEntryUnlocked')).replaceAll('export ','')+
    ';return {captureLiveSnapshot,restoreHistoryEntryById};');
  const api=factory(async()=>{throw Error('failed');},()=>({id:'a'}),()=>1,async()=>({ok:true}));
  const save=api.captureLiveSnapshot({scope:{}},{});
  assert.ok((await api.restoreHistoryEntryById({},'a')).busy);
  await assert.rejects(save,/failed/);
  const restore=api.restoreHistoryEntryById({},'a');
  await assert.rejects(api.captureLiveSnapshot({scope:{}},{}),/正在/);
  assert.ok((await restore).ok);
});

test('IDB hydration includes a save performed during the pending read',async()=>{
  const make=new Function('loadHeavyStoreFromIdb','sanitizeStore','sanitizeSkinSettings','extension_settings','EXT_KEY',
    'saveHeavyStoreToIdb','reportIdbWriteResult','hasHeavyDataInLegacyObject',
    'let inMemoryStore,preHydrationDirty=false,idbHydrated=false;'+
    src.slice(src.indexOf('function mergeByIdArray'),src.indexOf('export function persistStore')).replaceAll('export ','')+
    ';return {hydrateStoreFromIdb,edit(store){inMemoryStore=store;preHydrationDirty=true;}};');
  let finish;
  const api=make(()=>new Promise(resolve=>{finish=resolve;}),s=>s,s=>s,{},'chrono',async()=>({ok:true}),()=>{},()=>false);
  const pending=api.hydrateStoreFromIdb();
  api.edit({snapshots:[{id:'new'}]});
  finish({snapshots:[{id:'old'}]});
  assert.deepEqual((await pending).snapshots.map(s=>s.id),['old','new']);
});

test('current snapshot ID is included in heavy payload and stale banner cannot roll back a different entry',()=>{
  const db=readFileSync(new URL('../chrono-db.js',import.meta.url),'utf8');
  const payload=new Function(db.slice(db.indexOf('function buildHeavyPayloads'),db.indexOf('async function writeHeavyPayloadsOnce'))+';return buildHeavyPayloads;')()({activeSnapshotId:'current'});
  assert.equal(payload.schemes.activeSnapshotId,'current');
  const qs=readFileSync(new URL('../quick-switcher.js',import.meta.url),'utf8');
  const key=new Function(qs.slice(qs.indexOf('function historyHeadKey'),qs.indexOf('function compactHistoryHtml'))+';return historyHeadKey;')();
  const first={historyStack:[{id:'one',createdAt:1}]};
  assert.equal(key(first),key(structuredClone(first)));
  assert.notEqual(key(first),key({historyStack:[{id:'one',createdAt:2}]}));
  assert.notEqual(key(first),key({historyStack:[]}));
});
