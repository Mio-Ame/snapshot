import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createNavStack } from '../nav-stack.js';
import { CHRONO_DB_NAME, CHRONO_DB_VERSION, CHRONO_STORES, extractLightSettings, hasHeavyDataInLegacyObject } from '../chrono-db.js';
import {
  MAX_HISTORY_ENTRIES,
  countTimelineOverrides,
  diffLiveAgainstBaseScheme,
  pushHistoryEntry,
  sanitizeTimelinesMap,
} from '../timelines.js';
import { extractHelperScriptsFromSettings, groupHelperScriptsByFolder } from '../tavern-helper-scripts.js';
import { renderPaginationBar } from '../pagination.js';
import { renderTokenMicroBar } from '../dashboard.js';
import { computeTokenBreakdown } from '../token-stats.js';
import { buildHomeSnapshotManifestItems, buildHomeSnapshotSummary } from '../core.js';
import { computeMobilePanelRect } from '../floating-panel.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('glass translucency, wand menu alignment, Home 3-line summary dedupe & invisible resize handle', () => {
  assert.match(DRAWER_BASE_STYLE, /--snap-glass:\s*rgba\(246,\s*248,\s*252,\s*0\.46\)/);
  assert.match(DRAWER_BASE_STYLE, /--snap-tile:\s*rgba\(255,\s*255,\s*255,\s*0\.48\)/);
  assert.match(DRAWER_BASE_STYLE, /--snap-tile-border:\s*rgba\(255,\s*255,\s*255,\s*0\.76\)/);
  assert.doesNotMatch(DRAWER_BASE_STYLE, /\.snap-resize-handle\.is-br::after/);

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const styleCss = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(drawerSrc, /MENU_ENTRY_ID = 'chrono_extensions_menu_item'/);
  assert.match(idxSrc, /fa-solid fa-hourglass-half fa-fw extensionsMenuExtensionButton/);
  assert.match(idxSrc, /时匣 · Curio/);
  assert.doesNotMatch(styleCss, /#snapshot-menu-entry/);

  const summary = buildHomeSnapshotSummary({
    name: '池清涟 · Gemini-v0.1.5',
    scope: { preset: true, persona: true, worldbooks: true, regex: true, api: true },
    preset: { name: 'Gemini-v0.1.5' },
    persona: { name: '池清涟' },
    worldbooks: { entries: { w1: {} } },
    regex: { global: { r1: true, r2: false }, character: { c1: true } },
    api: { model: 'gemini-2.5-pro' },
  });
  assert.match(summary, /Gemini-v0\.1\.5/);
  assert.match(summary, /池清涟/);
  assert.match(summary, /1 本书/);
  assert.match(summary, /2 正则/);
  assert.match(summary, /gemini-2\.5-pro/);
});

test('navStack restores nested view, params & scrollTop cleanly', () => {
  const nav = createNavStack();
  assert.equal(nav.size(), 0);
  nav.pushView({ view: 'char', params: { selectedCharId: 'hero.png' }, scrollTop: 320 });
  nav.pushView({ view: 'worldbook', subTab: '', params: { book: 'WB-1' }, scrollTop: 120 });
  assert.equal(nav.size(), 2);
  const p1 = nav.popView();
  assert.equal(p1.view, 'worldbook');
  assert.equal(p1.scrollTop, 120);
  const p2 = nav.popView();
  assert.equal(p2.view, 'char');
  assert.equal(p2.params.selectedCharId, 'hero.png');
  assert.equal(p2.scrollTop, 320);
  assert.equal(nav.popView().view, 'home');
});

test('chrono-db isolates heavy data from ST extension_settings', () => {
  assert.equal(CHRONO_DB_NAME, 'st_chrono_db');
  assert.deepEqual([...CHRONO_STORES], ['schemes', 'timelines', 'versions', 'avatars', 'history']);
  assert.equal(hasHeavyDataInLegacyObject({ snapshots: [{ id: 's1' }] }), true);
  assert.equal(hasHeavyDataInLegacyObject({ settings: { pageSize: 24 } }), false);
  const light = extractLightSettings({
    settings: { pageSize: 50, tempAvatars: { char: { a: { blobKey: 'k' } } } },
    snapshots: [{ id: 'big' }],
    charVersions: { c1: [] },
  });
  assert.equal(light.settings.pageSize, 50);
  assert.equal(light.snapshots, undefined);
  assert.equal(light.charVersions, undefined);
  assert.equal(light.settings.tempAvatars, undefined);
  assert.equal(light._migratedToIdb, true);
});

test('rollback history stack uses the configured cap and timelines diff overrides without cloning base scheme', () => {
  let stack = [];
  for (let i = 0; i < MAX_HISTORY_ENTRIES + 4; i++) {
    stack = pushHistoryEntry(stack, { id: `h${i}`, label: `node-${i}`, state: { i } });
  }
  assert.equal(stack.length, MAX_HISTORY_ENTRIES);
  assert.equal(stack[0].id, `h${MAX_HISTORY_ENTRIES + 3}`);

  const timelines = sanitizeTimelinesMap({
    'hero.png': [{
      id: 'tl1',
      name: '酸涩线',
      baseSchemeId: 'base1',
      overrides: {
        presetEntries: { p1: false, p2: true },
        worldbookEntries: { WB1: { '1': false } },
      },
    }],
  });
  const counts = countTimelineOverrides(timelines['hero.png'][0]);
  assert.deepEqual(counts, { presetCount: 2, wbCount: 1, total: 3 });

  const diff = diffLiveAgainstBaseScheme(
    { preset: { prompts: { p1: true, p2: true } }, worldbooks: { entries: { WB1: { '1': true, '2': false } } } },
    { p1: false, p2: true },
    { WB1: { '1': false, '2': false } },
  );
  assert.deepEqual(diff, { presetEntries: { p1: false }, worldbookEntries: { WB1: { '1': false } } });
});

test('TavernHelper folder grouping, Token paired layout, Bind Chat anti-squash & single-line pagination', () => {
  const cat = extractHelperScriptsFromSettings({
    tavern_helper: {
      script: {
        scripts: [
          { type: 'folder', id: 'f1', name: '实用工具', enabled: true, scripts: [{ id: 's1', name: 'Tool A', enabled: true }, { id: 's2', name: 'Tool B', enabled: false }] },
          { id: 's3', name: 'Loose', enabled: true },
        ],
      },
    },
  });
  const groups = groupHelperScriptsByFolder(cat.global);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, '实用工具');
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].name, '未分组');

  const stats = computeTokenBreakdown({
    preset: 'abcd',
    charWorldbook: 'efgh',
    charWorldbookGreen: 'ijkl',
    charGreenCount: 2,
    otherWorldbook: 'mn',
    otherWorldbookGreen: '',
    otherGreenCount: 0,
    character: 'op',
    persona: 'qr',
  });
  const collapsed = renderTokenMicroBar(stats, false);
  assert.match(collapsed, /当前上下文 /);
  const expanded = renderTokenMicroBar(stats, true, { wbExpanded: true });
  assert.match(expanded, /世界书/);
  assert.match(expanded, /常驻/);
  assert.match(expanded, /按词触发/);
  assert.doesNotMatch(expanded, /绿灯池|蓝灯/);

  assert.match(DRAWER_CARD_STYLE, /\.snap-bind-chat-list\s*\{[^}]*height:\s*auto;[^}]*max-height:\s*none;/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-chat-card\s*\{[^}]*flex:\s*0 0 auto;/);

  const pager = renderPaginationBar({ key: 'char', page: 1, totalPages: 2, totalItems: 30, pageSize: 24, showPageSize: true, pinned: true });
  assert.match(pager, /data-page-size-select="char"/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-pagination\.is-pinned\s*\{[^}]*flex-wrap:\s*nowrap;/);

  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  assert.match(vmSrc, /仅差异/);
  assert.match(vmSrc, /仅新版/);
  assert.match(vmSrc, /已移除/);
  assert.match(vmSrc, /只看已开/);
  assert.match(vmSrc, /保存微调并返回/);
  assert.match(vmSrc, /snap-vm-scheme-badge/);
});

test('computeMobilePanelRect allows partial bottom/side peek while keeping top header safely grabbable', () => {
  const vp = { width: 390, height: 844, offsetTop: 0 };
  // First open (no rect) stays safely centered inside viewport
  const initial = computeMobilePanelRect(vp, null, true);
  assert.equal(initial.x, 8);
  assert.ok(initial.y >= 8 && initial.y + initial.height <= vp.height - 8);

  // Hard top clamp prevents dragging above top menu bar
  const tooHigh = computeMobilePanelRect(vp, { x: 8, y: -120, width: 374, height: 440 });
  assert.equal(tooHigh.y, 8);

  // Allow dragging down leaving at least 56px header visible
  const draggedDown = computeMobilePanelRect(vp, { x: 8, y: 900, width: 374, height: 440 });
  assert.equal(draggedDown.y, 844 - 56);

  // Allow horizontal peek leaving minVisibleX = 110px visible
  const draggedLeft = computeMobilePanelRect(vp, { x: -500, y: 100, width: 374, height: 440 });
  assert.equal(draggedLeft.x, 110 - 374);
  const draggedRight = computeMobilePanelRect(vp, { x: 500, y: 100, width: 374, height: 440 });
  assert.equal(draggedRight.x, 390 - 110);
});

test('buildHomeSnapshotManifestItems keeps preset/persona even when in title and shows global bindings without active char', () => {
  const snap = {
    id: 's-1',
    name: '方祁洛 · Gemini-v2',
    scope: { preset: true, persona: true, charWorldbooks: true, regex: true, api: true, theme: true },
    preset: { name: 'Gemini-v2' },
    persona: { name: '方祁洛' },
    worldbooks: { entries: { wb1: {}, wb2: {} }, deletedBooks: ['missing-wb'] },
    regex: { global: { r1: true }, character: { r2: true } },
    api: { model: 'openai/gpt-4.1' },
    theme: { name: 'Glass' },
  };
  const bindings = {
    characters: { 'char-1': 's-1' },
    chats: { 'chat-a': 's-1', 'chat-b': 's-1' },
  };
  const resNoActive = buildHomeSnapshotManifestItems(snap, bindings, {
    activeCharId: '',
    activeChatId: '',
    charNameMap: { 'char-1': '方祁洛' },
  });
  assert.equal(resNoActive.items.find(i => i.kind === 'preset')?.value, 'Gemini-v2');
  assert.equal(resNoActive.items.find(i => i.kind === 'persona')?.value, '方祁洛');
  assert.equal(resNoActive.items.find(i => i.kind === 'worldbook')?.label, '2 本书');
  assert.equal(resNoActive.items.find(i => i.kind === 'worldbook')?.warn, '缺 1 本');
  assert.equal(resNoActive.items.find(i => i.kind === 'regex')?.label, '2 正则');
  assert.equal(resNoActive.items.find(i => i.kind === 'api')?.value, 'gpt-4.1');
  assert.ok(resNoActive.items.some(i => i.kind === 'theme'));
  assert.deepEqual(
    resNoActive.bindings.map(b => [b.label, b.isCurrent]),
    [['绑角色 · 方祁洛', false], ['绑 2 聊天', false]],
  );

  const resActive = buildHomeSnapshotManifestItems(snap, bindings, {
    activeCharId: 'char-1',
    activeChatId: 'chat-a',
    charNameMap: { 'char-1': '方祁洛' },
  });
  assert.equal(resActive.bindings[0].isCurrent, true);
  assert.equal(resActive.bindings[1].isCurrent, true);
});

test('Batch 1 light defaults preserve explicit choices and keep large CSS bodies out of settings',()=>{
  assert.equal(extractLightSettings({}).settings.showNativePersonaBar,true);
  assert.equal(extractLightSettings({}).settings.snapshotSort,'createdAt');
  const explicit=extractLightSettings({settings:{showNativePersonaBar:false,snapshotSort:'lastUsed'}});
  assert.equal(explicit.settings.showNativePersonaBar,false);
  assert.equal(explicit.settings.snapshotSort,'lastUsed');
  const profiles=Array.from({length:30},(_,i)=>({id:`css-${i}`,name:`方案${i}`,css:'/* retained in IDB */'.repeat(3000),updatedAt:100+i}));
  const raw={settings:{skin:{texture:'liquid',opacity:46,blur:28,fontStyle:'mixed',activeCssProfileId:'css-29',customCssEnabled:true,cssProfiles:profiles,unknownLargeField:'x'.repeat(100000)}}};
  const light=extractLightSettings(raw);
  assert.equal(light.settings.skin.activeCssProfileId,'css-29');
  assert.equal(light.settings.skin.texture,'liquid');
  assert.ok(light.settings.skin.cssProfiles.every(p=>p.css===''));
  assert.equal(light.settings.skin.unknownLargeField,undefined);
  assert.ok(Buffer.byteLength(JSON.stringify(light),'utf8')<10240);
  assert.equal(raw.settings.skin.cssProfiles[0].css,profiles[0].css);
  assert.ok(hasHeavyDataInLegacyObject(raw));
  assert.equal(hasHeavyDataInLegacyObject(light),false);
  const src=readFileSync(new URL('../chrono-db.js',import.meta.url),'utf8');
  const payload=new Function(src.slice(src.indexOf('function buildHeavyPayloads'),src.indexOf('async function writeHeavyPayloadsOnce'))+';return buildHeavyPayloads;')()(raw);
  assert.deepEqual(payload.schemes.skinCssProfiles,profiles);
  assert.equal(CHRONO_DB_VERSION,1);
});

async function batchOneStorageHarness(raw,read,write=async()=>({ok:true})) {
  const {sanitizeStore,createEmptyStore}=await import('../core.js');
  const {sanitizeSkinSettings}=await import('../skin.js');
  const source=readFileSync(new URL('../api.js',import.meta.url),'utf8');
  const settings={chrono:raw}, failures=[];
  const make=new Function('loadHeavyStoreFromIdb','sanitizeStore','sanitizeSkinSettings','extension_settings','EXT_KEY',
    'saveHeavyStoreToIdb','reportIdbWriteResult','hasHeavyDataInLegacyObject','extractLightSettings','saveSettingsDebounced','createEmptyStore',
    'let inMemoryStore=null,preHydrationDirty=false,idbHydrated=false;'+
    source.slice(source.indexOf('function mergeByIdArray'),source.indexOf('export function isNativeCharBarEnabled')).replaceAll('export ','')+
    ';return {loadStore,hydrateStoreFromIdb,persistStore,hydrated:()=>idbHydrated};');
  return {api:make(read,sanitizeStore,sanitizeSkinSettings,settings,'chrono',write,result=>failures.push(result),hasHeavyDataInLegacyObject,extractLightSettings,()=>{},createEmptyStore),settings,failures};
}

test('Batch 1 migrates legacy CSS with an existing IDB payload only after durable success',async()=>{
  const profile={id:'css',name:'Saved',css:'.snap-card { color: red; }',updatedAt:10};
  for(const ok of [true,false]) {
    const raw={settings:{skin:{activeCssProfileId:'css',cssProfiles:[profile]}}};
    let written;
    const h=await batchOneStorageHarness(raw,async()=>({snapshots:[]}),async store=>{written=structuredClone(store);return {ok};});
    const store=await h.api.hydrateStoreFromIdb();
    assert.equal(store.settings.skin.cssProfiles[0].css,profile.css);
    assert.equal(written.settings.skin.cssProfiles[0].css,profile.css);
    assert.equal(h.settings.chrono.settings.skin.cssProfiles[0].css,ok?'':profile.css);
  }
});

test('Batch 1 hydration preserves CSS through pending theme edits, respects CSS deletion and does not resurrect an empty library',async()=>{
  const profile={id:'css',name:'Saved',css:'.snap-card { color: red; }',updatedAt:10};
  for(const edit of ['theme','rename','body','delete','corrupt']) {
    let finish;
    const raw=extractLightSettings({settings:{skin:{activeCssProfileId:'css',cssProfiles:[profile]}}});
    const h=await batchOneStorageHarness(raw,()=>new Promise(resolve=>{finish=resolve;}));
    const store=h.api.loadStore();
    const pending=h.api.hydrateStoreFromIdb();
    if(edit==='theme') store.settings.skin.texture='frost';
    if(edit==='rename') store.settings.skin.cssProfiles[0].name='Renamed';
    if(edit==='body') store.settings.skin.cssProfiles[0].css='/* local edit */';
    if(edit==='delete') store.settings.skin.cssProfiles=[];
    h.api.persistStore(store);
    finish({skinCssProfiles:edit==='corrupt'?[null,3,profile,{name:'Recovered',css:'/* orphan */'}]:[profile]});
    const loaded=await pending;
    if(edit==='delete') assert.deepEqual(loaded.settings.skin.cssProfiles,[]);
    else {
      assert.equal(loaded.settings.skin.cssProfiles[0].css,edit==='body'?'/* local edit */':profile.css);
      assert.equal(loaded.settings.skin.activeCssProfileId,'css');
      if(edit==='rename') assert.equal(loaded.settings.skin.cssProfiles[0].name,'Renamed');
      if(edit==='corrupt') assert.ok(loaded.settings.skin.cssProfiles.some(p=>p.css==='/* orphan */'));
    }
  }
  const h=await batchOneStorageHarness(extractLightSettings({settings:{skin:{cssProfiles:[profile]}}}),async()=>({skinCssProfiles:[]}));
  assert.deepEqual((await h.api.hydrateStoreFromIdb()).settings.skin.cssProfiles,[]);
});

test('Batch 1 failed reads do not authorize writes, and legacy CSS survives failed persistence',async()=>{
  const profile={id:'css',name:'Saved',css:'/* legacy */',updatedAt:10};
  const raw={settings:{skin:{cssProfiles:[profile]}}};
  const failed=await batchOneStorageHarness(raw,async()=>{throw Error('read failed');},()=>assert.fail('write after failed read'));
  const loaded=await failed.api.hydrateStoreFromIdb();
  assert.equal(failed.api.hydrated(),false);
  assert.equal(loaded.settings.skin.cssProfiles[0].css,profile.css);
  assert.equal(failed.failures[0].error.message,'read failed');
  let calls=0;
  const h=await batchOneStorageHarness(raw,async()=>null,async()=>({ok:++calls===1}));
  await h.api.hydrateStoreFromIdb();
  h.settings.chrono=raw;
  h.api.persistStore(h.api.loadStore());
  await Promise.resolve();
  assert.equal(h.settings.chrono.settings.skin.cssProfiles[0].css,profile.css);
});

test('Batch 1 hydration reads reject open and request failures instead of treating stored data as empty',async()=>{
  const original=globalThis.indexedDB;
  try {
    for(const failure of ['open','read']) {
      globalThis.indexedDB={open(){
        const request={};
        queueMicrotask(()=>{
          if(failure==='open') {request.error=Error('open failed');request.onerror();return;}
          request.result={transaction:()=>({objectStore:()=>({get:()=>{
            const read={};
            queueMicrotask(()=>{read.error=Error('read failed');read.onerror();});
            return read;
          }})})};
          request.onsuccess();
        });
        return request;
      }};
      const db=await import(`../chrono-db.js?batch-one-failure=${failure}`);
      await assert.rejects(db.loadHeavyStoreFromIdb(),failure==='open'?/读取不可用/:/read failed/);
    }
  } finally {if(original===undefined)delete globalThis.indexedDB;else globalThis.indexedDB=original;}
});
