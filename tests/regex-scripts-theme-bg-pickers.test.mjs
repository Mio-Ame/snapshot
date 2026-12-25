import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BG_PICKER_PAGE_SIZE,
  filterAndPaginateBackgrounds,
  pickDefaultNonEmptyScope,
} from '../background-picker.js';

test('pickDefaultNonEmptyScope skips empty scopes in order and falls back to first', () => {
  assert.equal(pickDefaultNonEmptyScope({ global: 0, character: 3, preset: 15 }), 'character');
  assert.equal(pickDefaultNonEmptyScope({ global: 0, character: 0, preset: 12 }), 'preset');
  assert.equal(pickDefaultNonEmptyScope({ global: 5, character: 3, preset: 15 }), 'global');
  assert.equal(pickDefaultNonEmptyScope({ global: 0, character: 0, preset: 0 }), 'global');
  assert.equal(pickDefaultNonEmptyScope({ global: 0, local: 4 }, ['global', 'local']), 'local');
});

test('filterAndPaginateBackgrounds filters by filename and slices 24/page', () => {
  assert.equal(BG_PICKER_PAGE_SIZE, 24);
  const bgs = Array.from({ length: 60 }, (_, i) => ({
    kind: 'global',
    name: i < 5 ? `castle_${i}.png` : `room_${i}.jpg`,
  }));
  const p1 = filterAndPaginateBackgrounds(bgs, '', 1);
  assert.equal(p1.items.length, 24);
  assert.equal(p1.totalPages, 3);
  const p3 = filterAndPaginateBackgrounds(bgs, '', 99);
  assert.equal(p3.page, 3);
  assert.equal(p3.items.length, 12);
  const filtered = filterAndPaginateBackgrounds(bgs, 'CASTLE', 1);
  assert.equal(filtered.totalItems, 5);
  assert.equal(filtered.totalPages, 1);
});

test('UI wiring exposes smart scope counts, manual selection lock, theme selector & lazy bg gallery', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /state\.regexScopeCounts/);
  assert.match(tabsSrc, /snap-scope-zero/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /data-vs-hs-scope=/);
  assert.match(subSrc, /id="snap-ss-theme-btn"/);
  assert.match(subSrc, /id="snap-ss-bg-btn"/);
  assert.match(subSrc, /data-vs-pick-theme="1"/);
  assert.match(subSrc, /data-vs-pick-bg="1"/);

  const bgSrc = readFileSync(new URL('../background-picker.js', import.meta.url), 'utf8');
  assert.match(bgSrc, /loading="lazy"/);
  assert.match(bgSrc, /跟随当前背景/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /export function listInstalledThemes/);
  assert.match(apiSrc, /export async function listAvailableBackgrounds/);
  assert.match(apiSrc, /\/api\/backgrounds\/all/);
  assert.match(apiSrc, /#bg_menu_content \.bg_example/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /state\.regexScopeManual = true/);
  assert.match(idxSrc, /d\.scriptScopeManual = true/);
});
