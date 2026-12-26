import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeTokenBreakdownAsync } from '../token-stats.js';

const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
const tokenStatsSrc = readFileSync(new URL('../drawer-token-stats.js', import.meta.url), 'utf8');
const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
const cardActionsSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
const nativeUiSrc = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
const migrationViewSrc = readFileSync(new URL('../version-migration-view.js', import.meta.url), 'utf8');
const cropperSrc = readFileSync(new URL('../avatar-cropper.js', import.meta.url), 'utf8');
const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');

test('Batch 3.1: async race guards, focus guards, scrollTop delta compensation, and cropper title escaping', () => {
  assert.match(toolbarSrc, /_regexScopeSeq/);
  assert.match(toolbarSrc, /if \(seq !== state\._regexScopeSeq \|\| state\.regexScope !== nextScope \|\| state\.tab !== 'regex'\) return;/);
  assert.match(tokenStatsSrc, /subBody\.scrollTop = Math\.max\(0, subBody\.scrollTop \+ delta\);/);
  assert.match(cardActionsSrc, /let renderSeq = 0;/);
  assert.match(cardActionsSrc, /if \(seq !== renderSeq \|\| mode !== drawMode \|\| curIdx !== drawIdx \|\| !overlay\.isConnected\) return;/);
  assert.match(migrationViewSrc, /window\.matchMedia\?\.\('\(pointer: fine\)'\)\?\.matches/);
  assert.doesNotMatch(cropperSrc, /<div class="snap-sub-title">\$\{title\}<\/div>/);
});

test('Batch 3.2: lazy collapsed group rendering, IME protection, and concurrency<=4 token counting', async () => {
  assert.match(tabsSrc, /\$\{collapsed \? '' : node\.items\.map/);
  assert.match(tabsSrc, /\$\{collapsed \? '' : group\.scripts\.map\(renderRow\)\.join\(''\)\}/);
  assert.match(toolbarSrc, /const needsLazyRender =/);
  assert.match(tokenStatsSrc, /const maxConc = Math\.min\(4, Math\.max\(1, missing\.length\)\);/);
  assert.match(nativeUiSrc, /compositionstart/);
  assert.match(nativeUiSrc, /compositionend/);
  assert.match(nativeUiSrc, /if \(ev\?\.isComposing \|\| isComposing\) return;/);

  // Behavioral check: computeTokenBreakdownAsync never runs > 4 worldbooks concurrently
  let active = 0;
  let peak = 0;
  const fakeCounter = {
    async count(text) {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise(r => setTimeout(r, 5));
      active -= 1;
      return { tokens: String(text || '').length, approx: true };
    },
  };
  const books = Array.from({ length: 10 }, (_, i) => ({
    name: `book-${i}`,
    displayName: `Book ${i}`,
    role: 'global',
    roleTag: '全局',
    constantText: 'abc',
    greenText: 'de',
    constantCount: 1,
    greenCount: 1,
    totalEntries: 2,
  }));
  const res = await computeTokenBreakdownAsync({ worldbooks: books }, fakeCounter);
  assert.equal(res.wbBreakdown.books.length, 10);
  // Each worker runs constant + green in parallel (2 counts per book * 4 workers = 8 max)
  assert.ok(peak <= 8, `expected peak concurrency <= 8, got ${peak}`);
});

test('Batch 3.3: backup export filename uses curio-backup-YYYYMMDD.json', () => {
  assert.match(subpageActionsSrc, /curio-backup-\$\{ymd\}\.json/);
  assert.doesNotMatch(subpageActionsSrc, /downloadJsonFile\('snapshot-backup\.json'/);
});
