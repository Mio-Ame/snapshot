import test from 'node:test';
import assert from 'node:assert/strict';
import { findCharacterByAvatarOrId } from '../core.js';
import { normalizeStMateWorldbookGroups, normalizeWboWorldbookGroups } from '../ecosystem-adapters.js';
import { commitQuickSwitcherSelection } from '../quick-switcher-model.js';
import { createSubpageBackHandler } from '../subpage-back.js';

test('worldbook adapters keep all assignments to the same group', () => {
  const map = { BookA: 'Shared', BookB: 'Shared', BookC: 'Shared' };
  const wbo = normalizeWboWorldbookGroups({ bookGroups: map });
  const stMate = normalizeStMateWorldbookGroups({ worldbookGroupMap: map });
  assert.equal(wbo.groups.length, 1);
  assert.equal(stMate.groups.length, 1);
  assert.deepEqual(wbo.assignments, map);
  assert.deepEqual(stMate.assignments, Object.fromEntries(Object.keys(map).map(book => [book, 'stmate:Shared'])));
});

test('cross-platform lookup tolerates case and PNG suffix differences, preserving exact avatar priority', () => {
  const windows = { id: '10', avatar: 'Chrono.PNG' };
  const ios = { id: 'chrono', avatar: 'Other.png' };
  assert.equal(findCharacterByAvatarOrId([ios, windows], 'CHRono.png'), windows);
  assert.equal(findCharacterByAvatarOrId([ios, windows], 'Chrono.PNG'), windows);
  assert.equal(findCharacterByAvatarOrId([ios, windows], 'chrono'), ios);
  assert.equal(findCharacterByAvatarOrId([windows], 'chrono'), windows);
  assert.equal(findCharacterByAvatarOrId([windows], 'missing'), null);
});

test('shared subpage back preserves drafts and preview until confirmed, including after returning to overview', () => {
  const draft = { type: 'createPersona', previewAvatarUrl: 'blob:preview' };
  let page = draft;
  let armed = false;
  let closes = 0;
  let renders = 0;
  const shell = {
    elSubBody: { scrollTop: 80 },
    getSubpage: () => page,
    armConfirm: () => { armed = true; },
    isConfirmArmed: () => armed,
    clearConfirm: () => { armed = false; },
    toast() {},
    closeSubpage() { closes++; const popped = page; page = null; return popped; },
  };
  const back = createSubpageBackHandler(shell, { render: () => renders++, isPersonaEditorDirty: p => !!p.pendingAvatarFile });
  back();
  assert.equal(closes, 0);
  assert.equal(page.previewAvatarUrl, 'blob:preview');
  back();
  assert.equal(closes, 1);
  page = { type: 'viewSnapshot', subTab: 'persona', dirty: true };
  back();
  assert.equal(page.subTab, 'overview');
  assert.equal(renders, 1);
  back();
  assert.equal(closes, 1);
  back();
  assert.equal(closes, 2);
});

test('quick switcher changes selection and undo state only for a successful apply', async () => {
  const marks = [];
  const success = () => marks.push('applied');
  for (const result of [undefined, false, { ok: false }, { ok: false, cancelled: true }]) {
    assert.equal(await commitQuickSwitcherSelection(async () => result, success), false);
  }
  await assert.rejects(commitQuickSwitcherSelection(async () => { throw new Error('apply failed'); }, success));
  assert.deepEqual(marks, []);
  assert.equal(await commitQuickSwitcherSelection(async () => ({ ok: true }), success), true);
  assert.deepEqual(marks, ['applied']);
});

test('independent avatar requests can complete in reverse order and clearing invalidates pending loads', async () => {
  const { createAvatarOverlayController } = await import('../avatar-wardrobe.js');
  const pending = new Map();
  const overlays = createAvatarOverlayController({
    getHostContext: () => ({ charId: 'c', userId: 'u' }),
    loadBlob: key => new Promise(resolve => pending.set(key, resolve)),
  });
  const character = overlays.setSlotOverride('char', 'character', 'c');
  const user = overlays.setSlotOverride('user', 'user', 'u');
  pending.get('user')(new Blob(['user']));
  await user;
  pending.get('character')(new Blob(['character']));
  await character;
  overlays.clearOverride('user');
  assert.equal(overlays.hasActive(), true);
  const replacement = overlays.setSlotOverride('char', 'new-character', 'c');
  overlays.clearOverride('char');
  pending.get('new-character')(new Blob(['new-character']));
  await replacement;
  assert.equal(overlays.hasActive(), false);
});

test('all ambient swatches retain AA text contrast and distinct dark shells', async () => {
  const { AMBIENT_SWATCHES, buildSkinCssVars, hexToRgb } = await import('../skin.js');
  const luminance = ({ r, g, b }) => [r, g, b].map(v => {
    const channel = v / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  const shells = new Set();
  for (const swatch of AMBIENT_SWATCHES) {
    for (const appearanceMode of ['light', 'dark']) {
      const { vars } = buildSkinCssVars({ ambientColor: swatch.hex, appearanceMode, useAmbientEngine: true, opacity: 40 });
      const [r, g, b, alpha] = vars['--snap-cta-bg'].match(/[\d.]+/g).map(Number);
      assert.equal(alpha, 1);
      assert.ok(ratio({ r, g, b }, hexToRgb(vars['--snap-cta-ink'])) >= 4.5, swatch.label);
      const accentSurface = appearanceMode === 'dark' ? '#51545f' : '#d8dce2';
      assert.ok(ratio(hexToRgb(vars['--snap-accent']), hexToRgb(accentSurface)) >= 4.5, swatch.label);
      if (appearanceMode === 'dark') {
        assert.ok(Number(vars['--snap-glass'].match(/[\d.]+/g).at(-1)) >= 0.84, swatch.label);
        shells.add(vars['--snap-glass']);
      }
    }
  }
  assert.equal(shells.size, AMBIENT_SWATCHES.length);
});
