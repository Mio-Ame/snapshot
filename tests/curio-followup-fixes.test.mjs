import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEmptyStore, sanitizeStore, assignCharacterBinding, assignChatBinding, shouldSwitchSnapshotCharacter } from '../core.js';
import { ensureDefaultCharVersion, normalizeSnapshotCharVersion, resolveSnapshotCharVersion } from '../char-versions.js';
import { countMissingEnabledEntryStates } from '../worldbook-snapshot-state.js';
import { sanitizeSkinSettings, applySkinToShadow, applyTexturePreset, buildSkinCssVars } from '../skin.js';
import { LAYOUT_POLISH_STYLE } from '../styles/layout-polish.js';

const src = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('Deleted disabled worldbook entries are not reported missing, but enabled / strategy-only entries are', () => {
  assert.equal(countMissingEnabledEntryStates({a:{uid:1}}, {1:true, 2:false, 3:true}, {2:'constant', 4:'vectorized'}), 2);
  assert.equal(countMissingEnabledEntryStates({}, {2:false}, {2:'constant'}), 0);
});

test('Stable character version references resolve updated text, preserve legacy inline snapshots and never modify absent/wrong characters', () => {
  const store = createEmptyStore();
  const ver = ensureDefaultCharVersion(store,'hero',{description:'initial',system_prompt:'system',post_history_instructions:'history'});
  const ref = {id:ver.id,name:ver.name};
  ver.description='updated';
  assert.equal(resolveSnapshotCharVersion(ref, store.charVersions.hero).fields.description,'updated');
  assert.equal(resolveSnapshotCharVersion(ref, []),null);
  assert.equal(resolveSnapshotCharVersion({ ...ref, fields:{description:'legacy'} }, store.charVersions.hero).fields.description,'legacy');
  assert.equal(normalizeSnapshotCharVersion({versionId:ver.id}).id,ver.id);
  assert.match(src('api.js'), /const targetCharId = isDifferentChar \? '' : curCharId;/);
  assert.match(src('api.js'), /snap\.charVersion = \{ id: ver\.id, name: ver\.name \}/);
});

test('Independent native defaults and solid texture round-trip', () => {
  assert.equal(createEmptyStore().settings.showNativePersonaBar,true);
  assert.equal(sanitizeStore({settings:{showNativePersonaBar:false}}).settings.showNativePersonaBar,false);
  const solid = sanitizeSkinSettings(applyTexturePreset({}, 'solid'));
  assert.equal(solid.texture,'solid');
  assert.equal(solid.opacity,99);
  assert.equal(solid.blur,0);
  assert.equal(buildSkinCssVars(solid).vars['--snap-glass-filter'],'none');
  assert.equal(buildSkinCssVars({...solid,appearanceMode:'dark'}).vars['--snap-glass-filter'],'none');
  const classes = new Set();
  const root = {setAttribute(){},style:{setProperty(){}},classList:{toggle(k,on){on?classes.add(k):classes.delete(k)},add(k){classes.add(k)},remove(k){classes.delete(k)}}};
  applySkinToShadow(root,null,solid);
  assert.equal(classes.has('is-solid-texture'),true);
  applySkinToShadow(root,null,applyTexturePreset(solid,'frost'));
  assert.equal(classes.has('is-solid-texture'),false);
  assert.match(LAYOUT_POLISH_STYLE,/\.snap-root\.is-solid-texture \.snap-drawer\s*\{[^}]*background-color: var\(--snap-solid\)[^}]*backdrop-filter: none/);
  assert.doesNotMatch(src('subpages.js'),/data-skin-mobile-glass/);
});

test('Per-snapshot switch preference survives sanitization and overrides the global default in detail and audit', () => {
  const st = sanitizeStore({snapshots:[{id:'a',name:'A',switchCharacter:false},{id:'b',name:'B',switchCharacter:true},{id:'c',name:'Legacy'}]});
  const [a,b,c] = st.snapshots;
  assert.equal(a.switchCharacter,false);
  assert.equal(b.switchCharacter,true);
  assert.equal(c.switchCharacter,undefined);
  assert.equal(shouldSwitchSnapshotCharacter(a,{switchCharacter:true}),false);
  assert.equal(shouldSwitchSnapshotCharacter(b,{switchCharacter:false}),true);
  assert.equal(shouldSwitchSnapshotCharacter(c,{switchCharacter:true}),true);
  assert.equal(shouldSwitchSnapshotCharacter(c,{}),false);
  assert.equal(shouldSwitchSnapshotCharacter(b,{},false),false);
  assert.equal(shouldSwitchSnapshotCharacter(a,{},true),true);
  assert.match(src('snapshot-workflow.js'),/shouldSwitchSnapshotCharacter\(snap, state.store.settings.defaultApply\)/);
  assert.match(src('drawer-subpage-actions.js'),/shouldSwitchSnapshotCharacter\(patched, state.store.settings.defaultApply, d.switchChar\)/);
  assert.match(src('snapshot-detail-actions.js'),/switchChar: d.switchChar \?\? null/);
  assert.match(src('snapshot-workflow.js'),/fresh.switchCharacter = old.switchCharacter/);
});

test('Token bar scroll compensation is limited to bars above the viewport', () => {
  const source = src('drawer-token-stats.js');
  assert.match(source,/prevRect.bottom <= scrollRect.top \+ 1/);
  assert.match(source,/if \(isAboveViewport && prevH > 0\)/);
  assert.match(source,/interactive: true,\s*expandedTokenBooks/);
});

test('Quick binding toggles both canonical keys and native Char version uses complete five-field undo', () => {
  const st=createEmptyStore();
  assignCharacterBinding(st.bindings, 'char', 'snap');
  assignChatBinding(st.bindings, 'chat', 'snap','char');
  assignChatBinding(st.bindings,'chat','','char');
  assert.equal(st.bindings.chats.chat,undefined);
  assert.equal(st.bindings.chatChars.chat,undefined);
  assert.equal(st.bindings.characters.char,'snap');
  assert.match(src('index.js'),/const targetId = alreadyBound \? '' : snapId/);
  assert.match(src('index.js'),/onSwitchCharVersion: async \(charId, vid\)/);
  assert.match(src('index.js'),/fields: pickCharVersionFields\(live\)/);
  assert.match(src('native-tavern-ui.js'),/data-chrono-char-ver-id/);
  assert.match(src('native-tavern-ui.js'),/if \(isCharOn\(\) \|\| isPersonaOn\(\)\) syncCharVersionButton\(\)/);
  assert.match(src('card-actions.js'),/else delete state\.store\.activeCharVersions\[charId\]/);
});

test('Snapshot applies preset then API, and new persona backup resolves a version ID before persisting', () => {
  const api = src('api.js');
  const body = api.slice(api.indexOf('export async function applySnapshotLive'));
  assert.ok(body.indexOf('if (snap.scope.preset && snap.preset') < body.indexOf('if (snap.scope.api && snap.api)'));
  assert.match(api,/autoBackupPersonaBeforeOverwrite\(store, p\);\s*matched = findMatchingPersonaVersion/);
});
