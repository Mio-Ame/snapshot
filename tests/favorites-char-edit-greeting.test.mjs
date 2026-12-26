import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  SNAPSHOT_SORT_MODES,
  estimateSnapshotQuickTokens,
  sanitizeStore,
  sortSnapshots,
} from '../core.js';
import {
  formatGreetingPreviewSync,
  sanitizeGreetingHtml,
  simpleMarkdownToHtml,
} from '../greeting-preview.js';

test('scheme favorites and multi-dimension sorting respect pinnedFirst and all 5 modes', () => {
  assert.deepEqual(SNAPSHOT_SORT_MODES.map(m => m.id), [
    'lastUsed', 'updatedAt', 'createdAt', 'name', 'tokens',
  ]);

  const clean = sanitizeStore({
    settings: { snapshotSort: 'tokens', snapshotPinnedFirst: false },
    snapshots: [
      { id: 'a', name: 'B方案', starred: true, createdAt: 100, updatedAt: 200, lastUsedAt: 300 },
      { id: 'b', name: 'A方案', createdAt: 500, updatedAt: 400, lastUsedAt: 100 },
    ],
  });
  assert.equal(clean.settings.snapshotSort, 'tokens');
  assert.equal(clean.settings.snapshotPinnedFirst, false);
  assert.equal(clean.snapshots[0].starred, true);
  assert.equal(clean.snapshots[0].createdAt, 100);
  assert.equal(clean.snapshots[0].lastUsedAt, 300);

  const list = [
    { id: 's1', name: 'zeta', createdAt: 10, updatedAt: 100, lastUsedAt: 200, scope: { preset: true }, preset: { prompts: { p1: true } } },
    { id: 's2', name: 'alpha', starred: true, createdAt: 5, updatedAt: 50, lastUsedAt: 50, scope: {} },
    { id: 's3', name: 'beta', createdAt: 30, updatedAt: 300, lastUsedAt: 150, scope: { preset: true }, preset: { prompts: { p1: true, p2: true, p3: true } } },
  ];

  assert.deepEqual(sortSnapshots(list, { sortBy: 'lastUsed', pinnedFirst: true }).map(x => x.id), ['s2', 's1', 's3']);
  assert.deepEqual(sortSnapshots(list, { sortBy: 'lastUsed', pinnedFirst: false }).map(x => x.id), ['s1', 's3', 's2']);
  assert.deepEqual(sortSnapshots(list, { sortBy: 'updatedAt', pinnedFirst: false }).map(x => x.id), ['s3', 's1', 's2']);
  assert.deepEqual(sortSnapshots(list, { sortBy: 'createdAt', pinnedFirst: false }).map(x => x.id), ['s3', 's1', 's2']);
  assert.deepEqual(sortSnapshots(list, { sortBy: 'name', pinnedFirst: false }).map(x => x.id), ['s2', 's3', 's1']);
  assert.ok(estimateSnapshotQuickTokens(list[2]) > estimateSnapshotQuickTokens(list[0]));
  assert.deepEqual(sortSnapshots(list, { sortBy: 'tokens', pinnedFirst: false }).map(x => x.id), ['s3', 's1', 's2']);
});

test('greeting-preview sanitizes scripts/handlers and supports regex + messageFormatting hooks', () => {
  const dirty = '<div onclick="alert(1)">ok</div><script>evil()</script><a href="javascript:alert(2)">x</a>';
  const safe = sanitizeGreetingHtml(dirty);
  assert.doesNotMatch(safe, /<script|onclick=|javascript:/i);
  assert.match(safe, /<div>ok<\/div>/);

  assert.match(simpleMarkdownToHtml('**bold** *em* `code`'), /<strong>bold<\/strong>.*<em>em<\/em>.*<code>code<\/code>/);

  const rendered = formatGreetingPreviewSync('<status>HP: 100</status>', {
    charName: 'Alice',
    regexFn: (t, name) => t.replace('<status>', `<div class="st">${name}: `).replace('</status>', '</div>'),
    messageFormattingFn: t => `<div class="mf">${t}</div>`,
  });
  assert.equal(rendered, '<div class="mf"><div class="st">Alice: HP: 100</div></div>');
});

test('UI wiring: star chip, sort menu, in-place char desc edit, greeting zoom/render, scroll lock, folded cold fields', () => {
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../snapshot-workflow.js', import.meta.url), 'utf8');
  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  const caSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');

  // Favorites & sorting
  assert.match(tabsSrc, /data-snap-star=/);
  assert.match(tabsSrc, /data-snap-group="__starred__"/);
  assert.match(tabsSrc, /id="snap-sort-pinned-btn"/);
  assert.match(tabsSrc, /data-snap-sort=/);
  assert.match(idxSrc, /storedSnap\.lastUsedAt = Date\.now\(\)/);

  // In-place description edit + save as new version
  assert.match(ctSrc, /data-char-desc-edit=/);
  assert.match(ctSrc, /data-char-desc-save-new=/);
  assert.match(ctSrc, /data-char-desc-save=/);
  assert.match(caSrc, /ensureDefaultCharVersion\(state\.store, cid, live\)/);

  // Greeting preview native render + zoom modal
  assert.match(ctSrc, /data-char-greet-mode=/);
  assert.match(ctSrc, /data-char-greet-zoom=/);
  assert.match(caSrc, /openGreetingZoomModal/);
  assert.match(caSrc, /snap-greet-zoom-overlay/);

  // Scroll restoration in Char version mutations
  assert.match(caSrc, /function renderCharBodyPreservingScroll\([^)]*\)/);
  assert.match(caSrc, /requestAnimationFrame/);

  // Cold fields folded by default
  assert.match(ctSrc, /高级字段（性格 \/ 场景 \/ 系统提示词等）/);
});
