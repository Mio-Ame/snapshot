import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCharacterWorldbooks, cleanCharacterWorldbooks } from '../char-worldbooks.js';
import { createEmptyStore, findCharacterByAvatarOrId } from '../core.js';
import { preserveAboveViewportHeight, preserveScrollPosition } from '../scroll-preserve.js';
import { renderCharTab, renderUserTab, renderCharPreviewZoneHtml } from '../card-tabs.js';

const api = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
function bindingHost({ active = -1, nativeAux = true, ok = true } = {}) {
  const cards = [{ avatar: 'alpha.png', name: 'Alpha', data: { extensions: { world: 'Main', other: 'keep' } } }, { avatar: 'beta.png', name: 'Beta', data: { extensions: { world: 'Other' } } }];
  const settings = { world_info: { charLore: [{ name: 'alpha', extraBooks: ['Extra', 'Main', 'Extra'] }, { name: 'beta', extraBooks: ['Keep'] }] } };
  const cache = new Map([['alpha.png', { primaryWorldbook: 'Main', additionalWorldbooks: ['Extra'], description: 'untouched' }]]);
  const requests = [], native = [], saves = [];
  const code = api.slice(api.indexOf('  getCharWorldbooksById('), api.indexOf('  getChatWorldbook()'));
  const Host = new Function('characters', 'this_chid', 'findCharacterByAvatarOrId', 'readCharacterWorldbooks', 'cleanCharacterWorldbooks', 'getWorldInfoSettings', 'getCharaFileNameSafe', 'charSetAuxWorlds', 'saveSettingsDebounced', 'fetch', 'getRequestHeaders', 'fullCharDetailsCache', 'native', `const Host = { ${code} setCharPrimaryWorldbook: async name => { native.push(name); return true; } }; return Host;`)(cards, active, findCharacterByAvatarOrId, readCharacterWorldbooks, cleanCharacterWorldbooks, () => settings, card => card?.avatar.replace(/\.[^/.]+$/, ''), nativeAux ? (file, books) => { native.push([file, books]); settings.world_info.charLore.find(item => item.name === file).extraBooks = books; } : undefined, () => saves.push(true), async (url, req) => { requests.push([url, JSON.parse(req.body)]); return { ok, status: 500 }; }, () => ({}), cache, native);
  return { Host, cards, settings, cache, requests, native, saves };
}

test('per-character worldbooks match file name, deduplicate and exclude the primary book', () => {
  assert.deepEqual(readCharacterWorldbooks({ avatar: 'alpha.png', data: { extensions: { world: ' Main ' } } }, [{ name: 'alpha', extraBooks: ['Extra', 'Extra', 'Main', '', 1] }, { name: 'beta', extraBooks: ['Wrong'] }]), { primary: 'Main', additional: ['Extra'] });
  assert.deepEqual(cleanCharacterWorldbooks([' A ', 'A', 'Main'], 'Main'), ['A']);
  assert.deepEqual(readCharacterWorldbooks(null), { primary: null, additional: [] });
});

test('arbitrary character primary writes preserve unrelated attributes, update caches, and never switch chat', async () => {
  const env = bindingHost();
  await env.Host.setCharPrimaryWorldbookById('alpha.png', 'New');
  assert.deepEqual(env.requests[0], ['/api/characters/merge-attributes', { avatar: 'alpha.png', data: { extensions: { world: 'New' } } }]);
  assert.equal(env.cards[0].data.extensions.other, 'keep');
  assert.equal(env.cards[1].data.extensions.world, 'Other');
  assert.equal(env.cache.get('alpha.png').primaryWorldbook, 'New');
  await env.Host.setCharPrimaryWorldbookById('alpha.png', null);
  assert.equal(env.Host.getCharWorldbooksById('alpha.png').primary, null);
  assert.equal(env.cache.get('alpha.png').primaryWorldbook, '');
  const failed = bindingHost({ ok: false });
  await assert.rejects(failed.Host.setCharPrimaryWorldbookById('alpha.png', 'New'));
  assert.equal(failed.cards[0].data.extensions.world, 'Main');
  assert.equal(failed.cache.get('alpha.png').primaryWorldbook, 'Main');
  const active = bindingHost({ active: 0 });
  await active.Host.setCharPrimaryWorldbookById('alpha.png', 'New');
  assert.deepEqual(active.native, ['New']);
  assert.equal(active.requests.length, 0);
});

test('additional book writes use native filename API or preserve other characters in fallback settings', async () => {
  for (const nativeAux of [true, false]) {
    const env = bindingHost({ nativeAux });
    await env.Host.setCharAdditionalWorldbooksById('alpha.png', ['Main', 'New', 'New']);
    assert.deepEqual(env.Host.getCharWorldbooksById('alpha.png').additional, ['New']);
    assert.deepEqual(env.settings.world_info.charLore.find(item => item.name === 'beta').extraBooks, ['Keep']);
    assert.equal(env.requests.length, 0);
    assert.equal(env.saves.length, nativeAux ? 0 : 1);
    assert.deepEqual(env.cache.get('alpha.png').additionalWorldbooks, ['New']);
  }
});

test('async content fills compensate only fully-above content, including no scroll at page top', () => {
  for (const [top, bottom, beforeScroll, expected] of [[80, 180, 0, 0], [80, 180, 100, 100], [-250, -150, 300, 350], [-50, 50, 300, 300]]) {
    let height = 100;
    const changed = { getBoundingClientRect: () => ({ top, bottom, height }) };
    const scrollEl = { scrollTop: beforeScroll, getBoundingClientRect: () => ({ top: 0 }) };
    preserveAboveViewportHeight(changed, () => { height = 150; }, { scrollEl });
    assert.equal(scrollEl.scrollTop, expected);
  }
});

test('replacing cards retains clicked anchor after an earlier card collapses', () => {
  let offset = 250;
  const anchor = { getAttribute: attr => attr === 'data-anchor-id' ? 'char:c3' : null, getBoundingClientRect: () => ({ top: offset }) };
  const scrollEl = { scrollTop: 400, querySelector: () => anchor };
  preserveScrollPosition(anchor, () => { offset -= 120; }, { scrollEl });
  assert.equal(scrollEl.scrollTop, 280);
  scrollEl.scrollTop = 0;
  preserveScrollPosition(anchor, () => { offset += 5; }, { scrollEl, keepAtStart: true });
  assert.equal(scrollEl.scrollTop, 0);
});

test('Char/User toolbar retains legacy IDs in a single row and shows separate bound book types', () => {
  const shell = { elToolbar: { innerHTML: '' }, elBody: { innerHTML: '' }, elFooter: { innerHTML: '', classList: { add() {}, remove() {} } }, isConfirmArmed: () => false, shadow: { querySelectorAll: () => [] } };
  const state = { store: createEmptyStore(), charInfo: {}, characters: [], personas: [], userView: 'main', userSelectedIds: new Set(), charSelectedIds: new Set() };
  renderCharTab(shell, state);
  assert.match(shell.elToolbar.innerHTML, /id="snap-char-batch-btn"/);
  assert.match(shell.elToolbar.innerHTML, /id="snap-char-new-tag-btn"/);
  assert.doesNotMatch(shell.elToolbar.innerHTML, /\+ 标签|snap-tb-actions-row/);
  renderUserTab(shell, state);
  assert.match(shell.elToolbar.innerHTML, /id="snap-user-create-btn"/);
  assert.match(shell.elToolbar.innerHTML, /id="snap-user-batch-btn"/);
  assert.doesNotMatch(shell.elToolbar.innerHTML, /\+ 标签|snap-tb-actions-row/);
  const html = renderCharPreviewZoneHtml(state, { id: 'c', name: 'C', details: { firstMes: '', primaryWorldbook: 'Main', additionalWorldbooks: ['Extra'] } });
  assert.match(html, /主书/);
  assert.match(html, /附加/);
  assert.match(html, /data-char-open-wb="Extra"/);
  assert.match(html, /data-char-wb-remove="c"/);
});
