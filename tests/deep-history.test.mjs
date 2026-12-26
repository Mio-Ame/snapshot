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
  return new Function('pushSnapshotHistoryBackup','persistStore','Host','restoreWorldbookEntryMaps','isApplyingSnapshot','isCapturingSnapshot',
    src.slice(src.indexOf('function isRestorableState')).replaceAll('export ','') +
    ';return {restoreHistoryEntryById,restoreLastHistoryEntryLive,clearHistoryStack,deleteHistoryEntry};')(backup,()=>{},host,async()=>{},false,false);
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
