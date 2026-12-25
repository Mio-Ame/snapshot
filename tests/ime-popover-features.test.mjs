import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  PERSONA_DESCRIPTION_POSITIONS,
  PERSONA_DESCRIPTION_ROLES,
  applyBatchTagsToMeta,
  createEmptyStore,
  normalizePersonaEditorPayload,
  updatePersonaConnections,
} from '../core.js';
import { createImeSearchController } from '../ime-search.js';
import { createPopoverManager } from '../popover-manager.js';
import { renderCharTab, renderUserTab, dismissTagPopoversInPlace } from '../card-tabs.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { DRAWER_DESKTOP_STYLE } from '../drawer-desktop-style.js';

test('IME search controller pauses filtering during composition and debounces committed input by 120ms', () => {
  const scheduled = [];
  const cleared = [];
  const calls = [];
  let nextId = 1;
  const ctrl = createImeSearchController({
    debounceMs: 120,
    onFilter: (el, val) => calls.push({ id: el.id, val }),
    setTimer: (fn, ms) => {
      const id = nextId++;
      scheduled.push({ id, fn, ms });
      return id;
    },
    clearTimer: id => cleared.push(id),
  });

  const input = { id: 'snap-user-search', value: 'ni' };
  ctrl.handleCompositionStart({ target: input });
  assert.equal(ctrl.isComposing(input), true);
  ctrl.handleInput({ target: input, isComposing: false });
  assert.equal(calls.length, 0);
  assert.equal(scheduled.length, 0);

  input.value = '你好';
  ctrl.handleCompositionEnd({ target: input });
  assert.equal(ctrl.isComposing(input), false);
  assert.deepEqual(calls, [{ id: 'snap-user-search', val: '你好' }]);

  // Normal typing debounces 120ms and cancels prior timer
  input.value = '你';
  ctrl.handleInput({ target: input, isComposing: false });
  input.value = '世界';
  ctrl.handleInput({ target: input, isComposing: false });
  assert.equal(scheduled.length, 2);
  assert.equal(scheduled[0].ms, 120);
  assert.deepEqual(cleared, [scheduled[0].id]);
  scheduled[1].fn();
  assert.deepEqual(calls, [
    { id: 'snap-user-search', val: '你好' },
    { id: 'snap-user-search', val: '世界' },
  ]);

  // Cancel all clears pending timers cleanly
  input.value = 'x';
  ctrl.handleInput({ target: input, isComposing: false });
  ctrl.cancelAll();
  assert.ok(cleared.includes(scheduled[2].id));
});

test('popover manager enforces mutual exclusion and closes on click-outside and input focusin', () => {
  const listeners = new Map();
  const makeTarget = () => ({
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
  });
  const emit = (type, ev) => (listeners.get(type) || []).forEach(fn => fn(ev));

  const detA = { open: true, matches: s => s === 'details.snap-more[open]' || s === 'details.snap-more' || s === '.snap-more', removeAttribute() { this.open = false; } };
  const detB = { open: false, matches: s => s === 'details.snap-more' || s === '.snap-more', removeAttribute() { this.open = false; } };
  let customOpen = true;
  const root = makeTarget();
  const shadow = {
    querySelectorAll: sel => (sel === 'details.snap-more[open]' ? [detA, detB].filter(d => d.open) : []),
  };
  const mgr = createPopoverManager({
    root,
    shadow,
    doc: makeTarget(),
    hasCustomOpen: () => customOpen,
    onDismissCustom: () => {
      if (!customOpen) return false;
      customOpen = false;
      return true;
    },
  });

  // Opening detB closes detA and custom popover
  detB.open = true;
  emit('toggle', { target: detB });
  assert.equal(detA.open, false);
  assert.equal(customOpen, false);
  assert.equal(mgr.hasOpenPopover(), true);

  // Focusing a search input outside popovers closes detB
  const searchInput = { matches: sel => sel.includes('input') };
  emit('focusin', { target: searchInput, composedPath: () => [searchInput, root] });
  assert.equal(detB.open, false);
  assert.equal(mgr.hasOpenPopover(), false);

  // Pointerdown outside closes custom popover
  customOpen = true;
  const blankArea = { matches: () => false };
  emit('pointerdown', { target: blankArea, composedPath: () => [blankArea, root] });
  assert.equal(customOpen, false);
});

test('applyBatchTagsToMeta adds/removes tags cleanly while preserving metadata fields', () => {
  const charMeta = {
    c1: { series: 'Series A', versionLabel: 'v1', note: 'note', tags: ['old', 'keep'] },
  };
  const charRes = applyBatchTagsToMeta(charMeta, ['old'], ['c1', 'c2'], {
    addTags: ['new'],
    removeTags: ['old'],
    mode: 'char',
  });
  assert.equal(charRes.changedCount, 2);
  assert.deepEqual(charRes.globalTags, ['old', 'new']);
  assert.deepEqual(charMeta.c1, { series: 'Series A', versionLabel: 'v1', note: 'note', tags: ['keep', 'new'] });
  assert.deepEqual(charMeta.c2, { tags: ['new'] });

  const personaMeta = {
    p1: { locked: true, tags: ['a'] },
    p2: { locked: false, tags: ['a'] },
  };
  const pRes = applyBatchTagsToMeta(personaMeta, ['a'], ['p1', 'p2'], { removeTags: ['a'], mode: 'persona' });
  assert.equal(pRes.changedCount, 2);
  assert.deepEqual(personaMeta.p1, { locked: true, tags: [] });
  assert.equal(personaMeta.p2, undefined);
});

test('persona editor helpers normalize ST fields and update character connections immutably', () => {
  const payload = normalizePersonaEditorPayload({
    name: '  旅行者  ',
    title: '  副标题 ',
    description: '设定正文',
    lorebook: '书A',
    position: PERSONA_DESCRIPTION_POSITIONS.AT_DEPTH,
    depth: 9999,
    role: PERSONA_DESCRIPTION_ROLES.ASSISTANT,
    isDefault: 1,
    bindCurrentChar: true,
    bindCurrentChat: false,
  });
  assert.deepEqual(payload, {
    name: '旅行者',
    title: '副标题',
    description: '设定正文',
    lorebook: '书A',
    position: 4,
    depth: 999,
    role: 2,
    isDefault: true,
    bindCurrentChar: true,
    bindCurrentChat: false,
  });

  const base = [{ type: 'character', id: 'other.png' }];
  const bound = updatePersonaConnections(base, 'hero.png', true);
  assert.equal(base.length, 1);
  assert.equal(bound.length, 2);
  const dedup = updatePersonaConnections(bound, 'hero.png', true);
  assert.equal(dedup.length, 2);
  const unbound = updatePersonaConnections(dedup, 'hero.png', false);
  assert.deepEqual(unbound, [{ type: 'character', id: 'other.png' }]);
});

test('Char and User batch tagging renders checkboxes, action bar, and hides bare trash icon on User list', () => {
  const store = createEmptyStore();
  store.charTags = ['科幻'];
  store.personaTags = ['古风'];
  const shell = {
    elToolbar: { innerHTML: '' },
    elBody: { innerHTML: '' },
    elFooter: { innerHTML: '', hidden: false, classList: { add() {}, remove() {} } },
    isConfirmArmed: () => false,
    shadow: { querySelectorAll: () => [], getElementById: () => null },
  };
  const state = {
    tab: 'char',
    store,
    charInfo: { id: 'c1', name: 'Char 1' },
    characters: [{ id: 'c1', name: 'Char 1', avatar: 'c1.png' }, { id: 'c2', name: 'Char 2', avatar: 'c2.png' }],
    selectedCharId: '',
    charSearch: '',
    charTagFilter: '',
    charCreatingTag: false,
    charBatchMode: true,
    charSelectedIds: new Set(['c1']),
    charBatchPopover: 'add',
    charBatchDraftTags: new Set(['科幻']),

    currentPersona: { avatar_id: 'p1', name: 'User 1', description: 'desc' },
    personas: [
      { avatar_id: 'p1', name: 'User 1', description: 'desc' },
      { avatar_id: 'p2', name: 'User 2', description: 'desc 2', isDefault: true },
    ],
    selectedPersonaId: 'p2',
    userView: 'main',
    userSearch: '',
    userTagFilter: '',
    userCreatingTag: false,
    userInlineEditor: '',
    userConfirmDeleteId: '',
    userBatchMode: false,
    userSelectedIds: new Set(),
    userBatchPopover: '',
    userBatchDraftTags: new Set(),
    expandedPvIds: new Set(),
    lastPersonaSwitchUndo: null,
  };

  renderCharTab(shell, state);
  assert.match(shell.elToolbar.innerHTML, /id="snap-char-batch-btn"/);
  assert.match(shell.elBody.innerHTML, /data-char-batch-check="c1"/);
  assert.equal(shell.elFooter.hidden, false);
  assert.match(shell.elFooter.innerHTML, /批量添加标签/);
  assert.match(shell.elFooter.innerHTML, /id="snap-batch-new-tag-input"/);

  state.tab = 'user';
  renderUserTab(shell, state);
  assert.match(shell.elToolbar.innerHTML, /id="snap-user-batch-btn"/);
  assert.equal(shell.elFooter.hidden, false);
  assert.match(shell.elFooter.innerHTML, /snap-pagination is-pinned/);
  assert.doesNotMatch(shell.elFooter.innerHTML, /snap-batch-bar-row/);
  assert.match(shell.elBody.innerHTML, /data-p-full-edit="p2"/);
  assert.match(shell.elBody.innerHTML, /data-p-trash-prompt="p2"/);
  // Trash icon may appear inside the collapsed .snap-more-menu popover, never bare on the outer card row.
  const withoutMoreMenus = shell.elBody.innerHTML.replace(/<div class="snap-more-menu">[\s\S]*?<\/div>\s*<\/details>/g, '');
  assert.doesNotMatch(withoutMoreMenus, /ICONS\.trash|<polyline points="3 6 5 6 21 6"/);

  state.userConfirmDeleteId = 'p2';
  renderUserTab(shell, state);
  assert.match(shell.elBody.innerHTML, /确定要从酒馆删除人设/);
  assert.match(shell.elBody.innerHTML, /data-p-trash="p2"/);

  state.userCreatingTag = true;
  assert.equal(dismissTagPopoversInPlace(shell, state), true);
  assert.equal(state.userCreatingTag, false);
});

test('visual cohesion guards: zero solid black CTA, refractive glass, transparent subpage, Bug #3 isolation, migration cards', () => {
  const skinSrc = readFileSync(new URL('../skin.js', import.meta.url), 'utf8');
  const vmSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
  const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');

  assert.doesNotMatch(skinSrc, /#1d1d1f/i);
  assert.doesNotMatch(DRAWER_BASE_STYLE, /#1d1d1f/i);
  assert.doesNotMatch(DRAWER_CONTROL_STYLE, /#1d1d1f/i);
  assert.doesNotMatch(indexSrc, /keepSearchFocus|restoreInputFocus/);

  assert.match(DRAWER_BASE_STYLE, /rgba\(246, 248, 252, 0\.46\)/);
  assert.match(DRAWER_BASE_STYLE, /--snap-cta-bg:\s*#4E6E81/i);
  assert.match(DRAWER_BASE_STYLE, /--snap-menu-bg:\s*rgba\(255, 255, 255, 0\.82\)/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-subpage \{[\s\S]*?background: transparent;[\s\S]*?backdrop-filter: none;/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-sub-foot \{[\s\S]*?padding: 11px 14px calc\(15px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-more \{[\s\S]*?isolation: isolate;/);
  assert.match(DRAWER_CONTROL_STYLE, /\.snap-btn\.primary \{[\s\S]*?backdrop-filter: blur\(12px\)/);
  assert.doesNotMatch(DRAWER_DESKTOP_STYLE, /\.snap-dashboard-tile \{[^}]*backdrop-filter:/);
  assert.equal((vmSrc.match(/class="snap-card snap-migration-step"/g) || []).length, 3);
});
