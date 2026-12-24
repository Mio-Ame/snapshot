import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createLiveHostSync } from '../live-host-sync.js';
import { getGreetingSwipe, hasGreetingIndex, readGreetingIndex, restoreHostTheme } from '../host-snapshot-options.js';
import { applyEntryState, captureEntryState } from '../worldbook-snapshot-state.js';
import { normalizeRegexGrouping, scopedGroupLayout } from '../group-compat.js';
import { createEmptyStore, normalizeNativePreset, sanitizeStore } from '../core.js';

test('panel events debounce together and invalidate pending and in-flight work on close', async () => {
  const events = new EventEmitter();
  const types = {
    CHAT_CHANGED: 'chat', CHARACTER_EDITED: 'char', SETTINGS_UPDATED: 'settings',
    OAI_PRESET_CHANGED_AFTER: 'preset', WORLDINFO_UPDATED: 'world', PERSONA_CHANGED: 'persona',
  };
  let started = 0;
  let paints = 0;
  let finish;
  let begin;
  const refreshStarted = new Promise(resolve => { begin = resolve; });
  const refreshFinished = new Promise(resolve => { finish = resolve; });
  const sync = createLiveHostSync(events, types, async isCurrent => {
    started++;
    begin();
    await refreshFinished;
    if (isCurrent()) paints++;
  }, { delay: 1 });
  const session = sync.open();
  assert.equal(sync.open(), session);
  for (const event of Object.values(types)) {
    assert.equal(events.listenerCount(event), 1);
    events.emit(event);
  }
  await refreshStarted;
  assert.equal(started, 1);
  events.emit('char');
  sync.close();
  finish();
  for (const event of Object.values(types)) {
    assert.equal(events.listenerCount(event), 0);
    events.emit(event);
  }
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(started, 1);
  assert.equal(paints, 0);
  assert.notEqual(sync.open(), session);
  sync.close();
});

test('missing theme skips silently and the native theme change preserves custom CSS', () => {
  const power = { theme: 'Old', custom_css: 'body { color: teal; }', custom_css_enabled: false };
  const select = Object.assign(new EventTarget(), { value: 'Old', options: [{ value: 'New' }] });
  const style = { textContent: '' };
  const field = { value: 'unsaved CSS edit' };
  const enabled = { checked: false };
  const controls = { themes: select, 'custom-style': style, customCSS: field, customCSSEnabled: enabled };
  select.addEventListener('change', () => {
    power.theme = select.value;
    power.custom_css = 'theme CSS';
    power.custom_css_enabled = true;
    style.textContent = power.custom_css;
    field.value = power.custom_css;
    enabled.checked = true;
  });
  const doc = { getElementById: id => controls[id] };
  let saves = 0;
  assert.equal(restoreHostTheme('Missing', power, doc, () => saves++), false);
  assert.equal(restoreHostTheme('New', power, doc, () => saves++), true);
  assert.deepEqual(power, { theme: 'New', custom_css: 'body { color: teal; }', custom_css_enabled: false });
  assert.deepEqual([style.textContent, field.value, enabled.checked, saves], ['', 'unsaved CSS edit', false, 1]);
});

test('greeting indices distinguish main and alternate greetings even with no main greeting', () => {
  const ch = { first_mes: 'Main', data: { alternate_greetings: ['Alternate A', 'Alternate B'] } };
  const first = { swipe_id: 1, swipes: ['Main', 'Alternate A', 'Alternate B'] };
  assert.equal(readGreetingIndex(ch, first), 1);
  assert.equal(getGreetingSwipe(ch, [first], 0), 0);
  assert.equal(getGreetingSwipe(ch, [first, { is_user: true }], 0), null);
  assert.equal(getGreetingSwipe(ch, [first], 8), null);
  assert.equal(readGreetingIndex(ch, { ...first, gen_started: 'Generated swipe' }), null);
  const noMain = { ...ch, first_mes: '' };
  assert.equal(hasGreetingIndex(noMain, 0), false);
  assert.equal(readGreetingIndex(noMain, { swipe_id: 0 }), 1);
  assert.equal(getGreetingSwipe(noMain, [{ swipe_id: 0, swipes: ['Alternate A', 'Alternate B'] }], 2), 1);
});

test('worldbook capture and application patch only enable and explicitly recorded strategy', () => {
  const entry = { uid: 22, key: ['new keyword'], content: 'user-edited prose', constant: false, vectorized: true, depth: 7 };
  assert.deepEqual(captureEntryState({ x: entry }, true), { toggles: { 22: true }, strategies: { 22: 'vectorized' } });
  assert.deepEqual(applyEntryState({ x: entry }, { 22: false }), { changed: 1, skipped: 0 });
  assert.equal(entry.vectorized, true);
  assert.deepEqual(applyEntryState({ x: entry }, { 22: false }, { 22: 'constant', 23: 'selective' }), { changed: 1, skipped: 1 });
  assert.deepEqual(entry, { uid: 22, key: ['new keyword'], content: 'user-edited prose', constant: true, vectorized: false, depth: 7, disable: true });
});

test('optional snapshot fields round-trip without enabling old snapshot mount restoration', () => {
  const store = createEmptyStore();
  const worldbooks = {
    global: ['Global'], char: { primary: 'Main', additional: ['Aux'] },
    persona: { avatarId: 'p.png', book: 'Persona' }, chat: 'Chat', entries: { Persona: { 2: true } },
  };
  store.snapshots = [
    { id: 'old', name: 'Old', scope: { worldbooks: true }, worldbooks },
    { id: 'new', name: 'New', scope: { theme: true, greeting: true, worldbooks: true, worldbookStrategies: true }, theme: 'Violet', greeting: 0,
      worldbooks: { ...worldbooks, strategies: { Persona: { 2: 'constant', 3: 'invalid' } } } },
  ];
  const [legacy, snapshot] = sanitizeStore(JSON.parse(JSON.stringify(store))).snapshots;
  assert.equal(legacy.scope.worldbookBindings, undefined);
  assert.equal(legacy.scope.worldbookStrategies, undefined);
  assert.equal(snapshot.greeting, 0);
  assert.equal(snapshot.theme, 'Violet');
  assert.deepEqual(snapshot.worldbooks.persona, worldbooks.persona);
  assert.deepEqual(snapshot.worldbooks.strategies, { Persona: { 2: 'constant' } });
});

test('portable PT ranges and member lists work alongside canonical provider groups', () => {
  const prompts = ['a', 'b', 'c', 'd'].map(identifier => ({ identifier }));
  const entryGrouping = [
    { id: 'range', name: 'Range', startIdentifier: 'a', endIdentifier: 'c', mode: 'exclusive' },
    { id: 'list', name: 'List', memberIdentifiers: ['a', 'd', 'missing'] },
  ];
  const pt = normalizeNativePreset({ prompts, extensions: { entryGrouping } });
  assert.deepEqual(pt.promptGroupMap, { a: 'list', b: 'range', d: 'list' });
  assert.equal(pt.groups.every(group => group.managedByMembers), true);
  const bai = { extensions: { baibaiToolkit: { presetPromptGroups: { groups: [{ id: 'native' }], prompts: { a: { groupId: 'native' } } } } } };
  assert.deepEqual(normalizeNativePreset({ prompts, extensions: { entryGrouping } }, null, bai).promptGroupMap, { a: 'native' });
  const layouts = { scopes: { 'scoped:card.png': entryGrouping } };
  const scoped = scopedGroupLayout(layouts, 'scoped:card.png', 'character');
  assert.equal(normalizeRegexGrouping(scoped, ['a', 'b', 'c', 'd']).scripts.b.groupId, 'range');
  assert.equal(normalizeRegexGrouping(scoped, ['unrelated']), null);
});
