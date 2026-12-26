import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEmptyStore, sanitizeStore, assignCharacterBinding, assignChatBinding } from '../core.js';
import { ensureDefaultCharVersion, normalizeSnapshotCharVersion, resolveSnapshotCharVersion } from '../char-versions.js';
import { countMissingEnabledEntryStates } from '../worldbook-snapshot-state.js';
import { sanitizeSkinSettings, applySkinToShadow } from '../skin.js';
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

test('Independent native defaults and mobile glass option round-trip', () => {
  assert.equal(createEmptyStore().settings.showNativePersonaBar,true);
  assert.equal(sanitizeStore({settings:{showNativePersonaBar:false}}).settings.showNativePersonaBar,false);
  assert.equal(sanitizeSkinSettings({}).mobileGlass,false);
  assert.equal(sanitizeSkinSettings({mobileGlass:true}).mobileGlass,true);
  assert.match(LAYOUT_POLISH_STYLE,/\.snap-root:not\(\.is-mobile-glass\) \.snap-drawer/);
  assert.match(LAYOUT_POLISH_STYLE,/\.snap-root\.is-mobile-glass \.snap-drawer/);
  assert.match(src('skin.js'),/classList\.toggle\('is-mobile-glass', skin\.mobileGlass === true\)/);
  assert.match(src('drawer-subpage-actions.js'),/skin\.mobileGlass = !skin\.mobileGlass/);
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
