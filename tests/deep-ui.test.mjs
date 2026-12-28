import { normalizeHistoryLabel, resolveHistoryTitle } from '../home-batch2-helpers.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPopoverManager} from '../popover-manager.js';
import {createGlassSelector} from '../glass-selector.js';
import {auditContrast,contrast} from '../scripts/audit-contrast.mjs';
import {applyMigration,undoMigration,buildCharacterMigrationSummary} from '../version-migration.js';
import {escapeHtml} from '../core.js';
import {paginateList,renderPaginationBar} from '../pagination.js';

test('WCAG AA for every generated text/background pair, without rounding',()=>{
  assert.equal(contrast([0,0,0],[255,255,255]),21);
  const rows=auditContrast();
  assert.ok(rows.length>=17120);
  assert.deepEqual(rows.filter(r=>r.ratio<4.5),[]);
});

test('rotation and visual viewport scrolling reposition the active menu once and abort closes it',()=>{
  const ac=new AbortController(), win=new EventTarget(), root=new EventTarget();
  let frame,requests=0;
  win.requestAnimationFrame=cb=>{frame=cb;return ++requests;};
  win.cancelAnimationFrame=()=>{};
  win.visualViewport=Object.assign(new EventTarget(),{width:200,height:150,offsetLeft:10,offsetTop:60});
  const style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
  const menu={style,getBoundingClientRect:()=>({left:0,top:170,width:160,height:120,bottom:290})};
  const det={open:true,querySelector:()=>menu};
  createPopoverManager({root,shadow:{querySelectorAll:()=>[det]},doc:{defaultView:win},signal:ac.signal});
  win.dispatchEvent(new Event('orientationchange'));
  win.visualViewport.dispatchEvent(new Event('scroll'));
  assert.equal(requests,1);frame();
  assert.equal(style.maxHeight,'134px');
  assert.equal(style.transform,'translate(18px, -88px)');
  ac.abort();assert.equal(det.open,false);
});

test('selector closes even when overlay unregister fails',()=>{
  const original=globalThis.document;
  const el={addEventListener(){},setAttribute(){},querySelector(){return null;},isConnected:true};
  globalThis.document={createElement:()=>el};
  try {
    const selector=createGlassSelector({elDrawer:{appendChild(){}},registerOverlay:()=>()=>{throw Error('cleanup');}});
    selector.open({items:[]});selector.close();
    assert.equal(selector.isOpen(),false);
    assert.equal(el.hidden,true);
    assert.equal(el.innerHTML,'');
  } finally {globalThis.document=original;}
});

test('history renders literal names and empty-state controls after last deletion',()=>{
  const src=readFileSync(new URL('../subpages.js',import.meta.url),'utf8');
  const render=new Function('escapeHtml','ICONS','subHeadHtml','paginateList','renderPaginationBar','formatBackgroundDisplayName','normalizeHistoryLabel','resolveHistoryTitle',src.slice(src.indexOf('const HISTORY_PAGE_SIZE')).replace('export ','')+';return renderHistorySubpage;')(escapeHtml,{},String,paginateList,renderPaginationBar,String,normalizeHistoryLabel,resolveHistoryTitle);
  const shell={elSubHead:{},elSubBody:{},elSubFoot:{classList:{add(){},remove(){}}}};
  render(shell,{store:{historyStack:[{id:'a',createdAt:1,label:'A & B',fromSnapshotName:'<旧版>',state:{}}]}});
  assert.match(shell.elSubBody.innerHTML,/&lt;旧版&gt;/);
  assert.match(shell.elSubBody.innerHTML,/A &amp; B/);
  render(shell,{store:{historyStack:[]}});
  assert.match(shell.elSubBody.innerHTML,/data-history-clear disabled/);
  assert.doesNotMatch(shell.elSubBody.innerHTML,/data-history-restore/);
});

test('migration rejects stale selection, reports map-shaped regex and tolerates repeated undo',()=>{
  const store={snapshots:[],bindings:{characters:{}}};
  assert.throws(()=>applyMigration(store,'preset',[{id:'old'}],[{id:'old'}]),/变更/);
  assert.equal(store.migrationBackup,undefined);
  assert.equal(undoMigration(store).restored,0);
  const summary=buildCharacterMigrationSummary(store,{regex:{character:{a:true}}},'c',{}, {regex:[{id:'a',name:'Title'}]});
  assert.deepEqual(summary.regexDiff.carried,['Title']);
});

test('native pagination repeats without writes, restores inner button and releases reentry on exception',()=>{
  const src=readFileSync(new URL('../native-tavern-ui.js',import.meta.url),'utf8');
  const create=new Function('formatNativePaginationRange','signal',
    src.slice(src.indexOf('  const rendering ='),src.indexOf('  let isMutatingUserList'))+
    'const savedPagState = new WeakMap();'+
    src.slice(src.indexOf('  function restoreNativePaginationState'),src.indexOf('  function bindNativePagination'))+
    'return {guarded,restoreNativePaginationState,updateNativePaginationState};');
  const api=create(()=> 'page 1');
  let calls=0;
  assert.throws(()=>api.guarded('sync',()=>{api.guarded('sync',()=>calls++);throw Error('fixture');}));
  api.guarded('sync',()=>calls++);
  assert.equal(calls,1);
  let writes=0;
  const node=()=>{
    const attrs=new Map(),classes=new Set();
    let disabled=false;
    return {isConnected:true,
      get disabled(){return disabled;},set disabled(v){writes++;disabled=v;},
      getAttribute:k=>attrs.get(k)??null,setAttribute(k,v){writes++;attrs.set(k,v);},removeAttribute:k=>attrs.delete(k),
      classList:{contains:k=>classes.has(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k);}},
    };
  };
  let text='original';
  const nav={get textContent(){return text;},set textContent(v){text=v;writes++;}};
  const btn=node(),inner=node(),root=node();
  btn.querySelector=()=>inner;
  root.querySelector=sel=>sel.includes('nav')?nav:null;
  root.querySelectorAll=sel=>sel.includes('first')?[btn]:[];
  const page={page:1,totalPages:3,totalItems:30,pageSize:10};
  api.updateNativePaginationState(root,page);
  assert.equal(inner.disabled,true);
  const baseline=writes;
  api.updateNativePaginationState(root,page);
  assert.equal(writes,baseline);
  api.restoreNativePaginationState(root);
  assert.equal(inner.disabled,false);
  assert.equal(inner.getAttribute('aria-disabled'),null);
  assert.equal(text,'original');
});

test('compact history escapes punctuation and avoids duplicate actions for one entry',()=>{
  const src=readFileSync(new URL('../quick-switcher.js',import.meta.url),'utf8');
  const render=new Function('escapeHtml',src.slice(src.indexOf('function compactHistoryHtml'),src.indexOf('function stopBubble'))+';return compactHistoryHtml;')(escapeHtml);
  const entry={id:'"A"',label:'<旧版> & B',createdAt:1};
  const one=render([entry],true);
  assert.match(one,/&lt;旧版&gt; &amp; B/);
  assert.match(one,/data-qs-history-id="&quot;A&quot;" disabled/);
  assert.doesNotMatch(one,/回到最早/);
  assert.match(render([entry,{...entry,id:'b'}]),/回到最早/);
  assert.match(render(null),/暂无操作历史/);
});
