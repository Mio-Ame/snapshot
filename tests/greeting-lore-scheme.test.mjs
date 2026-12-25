import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildGreetingLoreIndex,
  computeGreetingLorePatch,
  parseGreetingLoreTags,
} from '../greeting-lore-scheme.js';
import { createEmptyStore, sanitizeStore } from '../core.js';

test('parseGreetingLoreTags handles fullwidth/ASCII colons, spaces, and 1200-char limit', () => {
  const g1 = `<!--- title： 抢婚线 --->
<!-- desc: 豪门订婚宴反转 -->
<!-- lore: 10, 12，15 18 -->
<!-- exclude: 15, 99 -->
<!-- route: 2 -->
正文开始...`;
  const parsed = parseGreetingLoreTags(g1, 1);
  assert.equal(parsed.swipeIndex, 1);
  assert.equal(parsed.routeIndex, 2);
  assert.equal(parsed.title, '抢婚线');
  assert.equal(parsed.desc, '豪门订婚宴反转');
  assert.deepEqual(parsed.loreUids, ['10', '12', '15', '18']);
  assert.deepEqual(parsed.excludeUids, ['15', '99']);
  assert.equal(parsed.hasLoreScheme, true);
  assert.equal(parsed.label, '第 2 条 · 抢婚线');

  // Tag beyond 1200 chars must be ignored
  const late = 'x'.repeat(1250) + '<!-- lore: 1, 2 -->';
  assert.equal(parseGreetingLoreTags(late, 0).hasLoreScheme, false);
});

test('buildGreetingLoreIndex & computeGreetingLorePatch only toggle managed/target/exclude UIDs', () => {
  const idx = buildGreetingLoreIndex({
    firstMes: '<!-- title: 日常线 -->\n<!-- lore: 1, 2 -->',
    alternateGreetings: [
      '<!-- title: 抢婚线 -->\n<!-- lore: 2, 3, 4 -->\n<!-- exclude: 4, 999 -->',
    ],
    chatSwipes: [],
  });
  assert.equal(idx.hasAnyScheme, true);
  assert.deepEqual([...idx.managedUidSet].sort(), ['1', '2', '3', '4']);

  // Entry 100 is non-managed common entry and MUST stay untouched!
  const bookEntries = [
    { uid: 1, enabled: true },
    { uid: 2, enabled: true },
    { uid: 3, enabled: false },
    { uid: 4, enabled: true },
    { uid: 100, enabled: true },
  ];
  const patch = computeGreetingLorePatch(idx, 1, bookEntries);
  assert.equal(patch.target.title, '抢婚线');
  // Expected: 1->false (other branch), 2 stays true, 3->true (target lore), 4->false (excluded), 999 ignored (missing), 100 untouched!
  assert.deepEqual(patch.uidMap, { '1': false, '3': true, '4': false });
  assert.equal(patch.enabledCount, 1);
  assert.equal(patch.disabledCount, 2);
  assert.equal(patch.diffCount, 3);
  assert.equal('100' in patch.uidMap, false);
  assert.equal('999' in patch.uidMap, false);
});

test('greeting lore hint setting defaults true and UI exposes all 3 entry points + rollback backup', () => {
  assert.equal(createEmptyStore().settings.showGreetingLoreHint, true);
  assert.equal(sanitizeStore({}).settings.showGreetingLoreHint, true);
  assert.equal(sanitizeStore({ settings: { showGreetingLoreHint: false } }).settings.showGreetingLoreHint, false);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /作者开场方案/);
  assert.match(tabsSrc, /还原当前档配置/);
  assert.match(tabsSrc, /data-gl-restore-drift=/);

  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  assert.match(ctSrc, /data-char-apply-gl=/);
  assert.match(ctSrc, /套用此开场世界书/);

  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  assert.match(apiSrc, /pushHistoryEntry\(store\.historyStack/);
  assert.match(apiSrc, /applyGreetingLoreSchemeLive/);
});
