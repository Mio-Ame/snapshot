import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICONS } from '../drawer.js';
import { createEmptyStore, escapeHtml, sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';
import { buildGreetingCacheKey } from '../greeting-preview.js';
import { clampQuickSwitcherPos, clampQuickSwitcherSize, normalizeQuickSwitcherSize } from '../quick-switcher-model.js';

const source = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('mini size survives storage sanitization and remains inside visual viewport bounds', () => {
  assert.equal(createEmptyStore().settings.quickSwitcherSize, null);
  for (const value of [null, [], { width: Infinity, height: 300 }, { width: -1, height: 200 }]) {
    assert.equal(normalizeQuickSwitcherSize(value), null);
  }
  const store = sanitizeStore({ settings: { quickSwitcherSize: { width: 480, height: 600 } } });
  assert.deepEqual(extractLightSettings(store).settings.quickSwitcherSize, { width: 480, height: 600 });
  const viewport = { width: 390, height: 700, offsetLeft: 13, offsetTop: 25 };
  const box = clampQuickSwitcherPos({ x: 999, y: 999 }, { viewport, customSize: store.settings.quickSwitcherSize });
  assert.equal(box.width, 374);
  assert.ok(box.left >= 21 && box.left + box.width <= 395);
  assert.ok(box.top >= 37 && box.top + box.maxHeight <= 713);
  assert.deepEqual(clampQuickSwitcherSize({ width: 10, height: 20 }, viewport), { width: 240, height: 200 });
  assert.deepEqual(clampQuickSwitcherSize({ width: 900, height: 900 }, { width: 220, height: 180 }), { width: 204, height: 156 });
});

test('greeting zoom renders its close icon and removes overlay after initial or subsequent render failures', async () => {
  const text = source('card-actions.js');
  assert.match(text, /import\s*\{\s*ICONS\s*\}\s*from\s*['"]\.\/drawer\.js['"]/);
  const start = text.indexOf('  function openGreetingZoomModal(');
  const fn = text.slice(start, text.indexOf('\n  function updateCharPreviewZoneInPlace', start));
  for (const failAt of [0, 1, 2]) {
    let writes = 0, removed = false, click;
    const messages = [];
    const overlay = { setAttribute() {}, addEventListener: (_, cb) => { click = cb; }, remove: () => { removed = true; } };
    Object.defineProperty(overlay, 'innerHTML', { set(value) {
      if (++writes === failAt) throw Error('render failure');
      assert.match(value, /data-gz-close="1"/);
      assert.match(value, /开场白 1\/2|开场白 2\/2/);
    } });
    const state = { characters: [{ id: 'c', name: 'Character', details: { firstMes: 'Hello', alternateGreetings: ['Second'] } }] };
    const shell = { elDrawer: { querySelector: () => null, appendChild: () => {} }, toast: (...args) => messages.push(args) };
    const open = new Function('state', 'Host', 'shell', 'document', 'ICONS', 'escapeHtml', 'buildGreetingCacheKey', 'resolveGreetingUserName', 'signal', 'console', `return (${fn});`)(state, {}, shell, { createElement: () => overlay }, ICONS, escapeHtml, buildGreetingCacheKey, () => '', undefined, { error() {} });
    open('c');
    await new Promise(resolve => setImmediate(resolve));
    if (failAt === 2) {
      await click({ stopPropagation() {}, target: { closest: selector => selector === '[data-gz-idx]' ? { dataset: { gzIdx: '1' } } : null } });
    }
    assert.equal(removed, failAt > 0);
    assert.deepEqual(messages, failAt ? [['开场白渲染失败', 'error']] : []);
  }
});

test('closing a mini-origin save restores mini once; nested or regular save pages do not', async () => {
  const text = source('index.js');
  const start = text.indexOf('onSubpageClose: popped => {') + 'onSubpageClose: '.length;
  const callback = text.slice(start, text.indexOf('\n    onToggleOpen:', start)).replace(/,\s*$/, '');
  for (const [origin, type, expected] of [[true, 'saveSnapshot', 1], [false, 'saveSnapshot', 0], [true, 'bindingsConfirm', 0]]) {
    const state = { returnToQuickSwitcher: origin, open: true };
    let closed = 0, opened = 0;
    const handler = new Function('state', 'closeDrawer', 'quickSwitcher', 'ac', 'revokeMigrationThumbs', `return (${callback});`)(state, () => { closed++; state.open = false; }, { open() { opened++; } }, { signal: { aborted: false } }, () => {});
    handler({ type });
    await new Promise(resolve => queueMicrotask(resolve));
    assert.equal(opened, expected);
    assert.equal(closed, expected);
    if (expected) {
      assert.equal(state.returnToQuickSwitcher, false);
      handler({ type });
      await new Promise(resolve => queueMicrotask(resolve));
      assert.equal(opened, 1);
    }
  }
});
