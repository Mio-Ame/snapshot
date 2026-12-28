import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BG_PICKER_PAGE_SIZE,
  buildBackgroundThumbUrls,
  extractBackgroundFilename,
  filterAndPaginateBackgrounds,
  parseBackgroundListPayload,
  pickDefaultNonEmptyScope,
} from '../background-picker.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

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

test('extractBackgroundFilename, buildBackgroundThumbUrls & parseBackgroundListPayload prevent [object Object] and dedupe', () => {
  assert.equal(extractBackgroundFilename('room 1.jpg'), 'room 1.jpg');
  assert.equal(extractBackgroundFilename({ file: 'a.png' }), 'a.png');
  assert.equal(extractBackgroundFilename({ name: 'b.webp' }), 'b.webp');
  assert.equal(extractBackgroundFilename({ bgfile: 'c.jpg' }), 'c.jpg');
  assert.equal(extractBackgroundFilename({}), '');
  assert.equal(extractBackgroundFilename(null), '');
  assert.equal(extractBackgroundFilename('[object Object]'), '');
  assert.equal(extractBackgroundFilename({ file: '[object Object]' }), '');

  const urls = buildBackgroundThumbUrls('夜晚 客厅.png');
  assert.equal(urls.thumb, '/thumbnail?type=bg&file=%E5%A4%9C%E6%99%9A%20%E5%AE%A2%E5%8E%85.png');
  assert.equal(urls.full, '/backgrounds/%E5%A4%9C%E6%99%9A%20%E5%AE%A2%E5%8E%85.png');

  const fromObj = parseBackgroundListPayload({
    images: [
      'a.jpg',
      { file: 'b.png' },
      { name: 'c.webp' },
      { bgfile: 'd.jpg' },
      {},
      null,
      '[object Object]',
      'a.jpg',
      { file: 'b.png' },
    ],
  });
  assert.deepEqual(fromObj.map(x => x.name), ['a.jpg', 'b.png', 'c.webp', 'd.jpg']);
  assert.equal(fromObj[0].thumb, '/thumbnail?type=bg&file=a.jpg');
  assert.equal(fromObj[0].path, '/backgrounds/a.jpg');

  const fromArr = parseBackgroundListPayload([{ file: 'x.jpg' }, 'y.png', { bad: true }]);
  assert.deepEqual(fromArr.map(x => x.name), ['x.jpg', 'y.png']);
});

test('UI wiring exposes smart scope counts, manual selection lock, theme selector & lazy bg gallery', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /state\.regexScopeCounts/);
  assert.match(tabsSrc, /snap-scope-zero/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /data-vs-hs-scope=/);
  assert.match(subSrc, /data-ss-tile-action="/);
  assert.match(subSrc, /action: 'theme'/);
  assert.match(subSrc, /action: 'background'/);
  assert.match(subSrc, /data-vs-pick-theme="1"/);
  assert.match(subSrc, /data-vs-pick-bg="1"/);

  const bgSrc = readFileSync(new URL('../background-picker.js', import.meta.url), 'utf8');
  const b6Src = readFileSync(new URL('../batch6-picker-helpers.js', import.meta.url), 'utf8');
  assert.match(bgSrc + b6Src, /loading="lazy"/);
  assert.match(bgSrc + b6Src, /data-bg-fallback=/);
  assert.match(bgSrc, /addEventListener\('error'/);
  assert.match(bgSrc, /不切换背景/);

  const tpSrc = readFileSync(new URL('../theme-picker.js', import.meta.url), 'utf8');
  assert.match(tpSrc, /emptyLabel = '不收录主题（应用时不改当前主题）'/);
  assert.match(tpSrc + readFileSync(new URL('../batch6-picker-helpers.js', import.meta.url), 'utf8'), /snap-theme-active-dot|snap-tp-check/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /export function listInstalledThemes/);
  assert.match(apiSrc, /export async function listAvailableBackgrounds/);
  assert.match(apiSrc, /fetch\('\/api\/backgrounds\/all',\s*\{\s*method:\s*'POST',\s*headers:\s*getRequestHeaders\(\)\s*\}\)/);
  assert.match(apiSrc, /parseBackgroundListPayload\(data\)/);
  assert.match(apiSrc, /#bg_menu_content \.bg_example\[bgfile\]/);
  assert.match(apiSrc, /#bg_system \.bg_example\[bgfile\]/);

  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-picker-sheet\s*\{[\s\S]*?max-height:\s*min\(78vh,\s*100%\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-picker-sheet\s*>\s*\.snap-input-wrap\s*\{[\s\S]*?flex:\s*0 0 auto;[\s\S]*?height:\s*36px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-grid\s*\{[\s\S]*?flex:\s*1 1 auto;[\s\S]*?minmax\(96px,\s*1fr\)[\s\S]*?gap:\s*10px;[\s\S]*?padding:\s*4px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-tile\.active\s*\{[\s\S]*?inset 0 0 0 1\.5px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tp-grid\s*\{[\s\S]*?padding:\s*4px;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-tp-card\.active\s*\{[\s\S]*?inset 0 0 0 1\.5px/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bg-tile-img\s*\{[\s\S]*?aspect-ratio:\s*4\s*\/\s*3;/);

  const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
  const detailActionsSrc = readFileSync(new URL('../snapshot-detail-actions.js', import.meta.url), 'utf8');
  assert.match(toolbarSrc, /state\.regexScopeManual = true/);
  assert.match(detailActionsSrc, /d\.scriptScopeManual = true/);
});
