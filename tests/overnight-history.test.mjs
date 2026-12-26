import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pushHistoryEntry } from '../timelines.js';
test('same consecutive state updates label and time without stacking', () => {
 const a = pushHistoryEntry([], {id:'a',label:'旧',createdAt:1,state:{kind:'quick-snapshot',x:1}});
 const b = pushHistoryEntry(a, {id:'b',label:'新',createdAt:2,state:{kind:'quick-snapshot',x:1}});
 assert.equal(b.length,1); assert.equal(b[0].id,'a'); assert.equal(b[0].label,'新'); assert.equal(b[0].createdAt,2);
});
const src = readFileSync(new URL('../api.js', import.meta.url),'utf8');
const start = src.indexOf('let historyRestoreInFlight');
const end = src.indexOf('\nasync function restoreHistoryEntryUnlocked',start);
const factory = new Function('restoreHistoryEntryUnlocked','persistStore',src.slice(start,end).replaceAll('export ', '') + ';return { restoreHistoryEntryById };');
test('restore mutex rejects overlapping calls and releases after rejection', async () => {
 let release;
 const api = factory(() => new Promise(r => release=r),()=>{});
 const first = api.restoreHistoryEntryById({},'bottom');
 assert.deepEqual(await api.restoreHistoryEntryById({},'bottom'),{ok:false,busy:true,label:''});
 release({ok:true}); assert.equal((await first).ok,true);
});
test('restore by id selects bottom and retains target with current-state backup', async () => {
 const a=src.indexOf('async function restoreHistoryEntryUnlocked');
 const body=src.slice(a);
 const restore=new Function('pushSnapshotHistoryBackup','persistStore',body+';return restoreHistoryEntryUnlocked;')(
 async store => {store.historyStack.unshift({id:'current',state:{}}); return true;},()=>{});
 const store={historyStack:[{id:'top',state:{}},{id:'bottom',fromSnapshotId:'snap-old',state:{},label:'最早'}]};
 assert.equal((await restore(store,'bottom',true)).ok,true);
 assert.equal(store.activeSnapshotId,'snap-old'); assert.deepEqual(store.historyStack.map(e=>e.id),['current','top','bottom']);
});
