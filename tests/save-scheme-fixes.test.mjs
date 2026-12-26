import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  SNAPSHOT_ROUTES,
  buildSchemeManifestRows,
  collectQuickSnapshotGroups,
  sanitizeStore,
  splitSnapshotRoute,
  toggleDraftDimensionOff,
} from '../core.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('default scene tags match exact 12 tags and support case-insensitive + custom tags', () => {
  assert.deepEqual([...SNAPSHOT_ROUTES], [
    '日常向', '剧情向', '酸涩向', '番外/if线', 'NSFW',
    '现代版', '古代版', '校园线', '职场线', '破镜重圆', '骨科线', '包养线',
  ]);
  assert.equal(SNAPSHOT_ROUTES.includes('省流版'), false);
  assert.equal(SNAPSHOT_ROUTES.includes('全开版'), false);
  assert.deepEqual(splitSnapshotRoute('江敛之 · NSFW'), { base: '江敛之', route: 'NSFW' });
  assert.deepEqual(splitSnapshotRoute('江敛之 · 番外/if线'), { base: '江敛之', route: '番外/if线' });
  assert.deepEqual(splitSnapshotRoute('江敛之 · 酸涩向'), { base: '江敛之', route: '酸涩向' });
  assert.deepEqual(splitSnapshotRoute('江敛之 · 赛博线', ['赛博线']), { base: '江敛之', route: '赛博线' });
});

test('sanitizeStore preserves customSceneTags, default charVersion scope, and inline charVersion fields', () => {
  const clean = sanitizeStore({
    settings: {
      customSceneTags: ['赛博线', 'NSFW', '  ', '赛博线', '宫斗线'],
      defaultSnapshotScope: { persona: true, charVersion: false },
    },
    snapshots: [
      {
        name: 'S1',
        scope: { charVersion: true },
        charVersion: {
          id: '',
          name: '当前设定',
          fields: {
            description: 'Hero desc',
            personality: 'Calm',
            scenario: 'City',
            system_prompt: 'Sys',
            post_history_instructions: 'PHI',
          },
        },
      },
    ],
  });
  assert.deepEqual(clean.settings.customSceneTags, ['赛博线', '宫斗线']);
  assert.equal(clean.settings.defaultSnapshotScope.charVersion, false);
  assert.equal(clean.snapshots[0].scope.charVersion, true);
  assert.equal(clean.snapshots[0].charVersion.fields.description, 'Hero desc');

  const manifest = buildSchemeManifestRows(clean.snapshots[0]);
  assert.equal(manifest[0].id, 'charVersion');
  assert.equal(manifest[0].label, '角色设定');
  assert.equal(manifest[0].included, true);

  toggleDraftDimensionOff(clean.snapshots[0], 'charVersion');
  assert.equal(clean.snapshots[0].charVersion, undefined);
  assert.equal(clean.snapshots[0].scope.charVersion, undefined);
});

test('collectQuickSnapshotGroups sorts unique groups and pins active character group first', () => {
  const groups = collectQuickSnapshotGroups([
    { group: '通用预设' },
    { group: '沈清' },
    { group: '宁为瑜' },
    { group: '宁为瑜' },
    { group: '' },
  ], '宁为瑜');
  assert.equal(groups[0], '宁为瑜');
  assert.deepEqual(groups, ['宁为瑜', '沈清', '通用预设']);
});

test('save scheme worldbook list, sticky headers, 5x2 scope grid, quick groups & custom scene tags wiring', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');

  // Group fold always re-renders list so collapsed groups populate their items
  const foldBlock = idxSrc.match(/const wbGroupFold[\s\S]*?return;\s*\}/)?.[0] || '';
  assert.match(foldBlock, /renderSaveSnapshotBookList\(shell, state, d\)/);

  // Entry switch updates in-place without calling renderSaveSnapshotBookList
  const swBlock = idxSrc.match(/const wbEntrySw[\s\S]*?return;\s*\}/)?.[0] || '';
  assert.match(swBlock, /applyLocalEntryState/);
  assert.doesNotMatch(swBlock, /renderSaveSnapshotBookList/);

  // Per-group pagination & scroll preservation
  assert.match(subSrc, /withPreservedScroll\(shell\.elSubpage/);
  assert.match(subSrc, /key:\s*`ss-wb-grp::\$\{sec\.id\}`/);
  assert.match(subSrc, /snap-ss-wb-entry-wrap \$\{isBookExp \? 'is-expanded' : ''\}/);

  // 6x2 paired Chinese SCOPE_ITEMS order (世界书紧跟角色与人设)
  const scopeBlock = subSrc.match(/const SCOPE_ITEMS = \[[\s\S]*?\];/)?.[0] || '';
  const keys = Array.from(scopeBlock.matchAll(/\['([a-zA-Z]+)',/g)).map(m => m[1]);
  assert.deepEqual(keys, [
    'charVersion', 'persona',
    'charWorldbooks', 'globalWorldbooks',
    'preset', 'reasoning',
    'api', 'regex',
    'theme', 'background',
  ]);
  assert.match(subSrc, /\['helperScripts', '酒馆助手脚本', 'code'\]/);
  assert.match(subSrc, /\['avatars', '专属头像', 'camera'\]/);

  // Quick groups & custom scene tag controls
  assert.match(subSrc, /data-ss-pick-group=/);
  assert.match(subSrc, /id="snap-ss-add-scene-btn"/);
  assert.match(subSrc, /data-ss-del-scene-tag=/);

  // Uncramped height & working sticky headers for group + expanded book title bar
  assert.doesNotMatch(DRAWER_CARD_STYLE, /\.snap-ss-wb-list\s*\{[^}]*max-height:/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-ss-wb-list \.snap-group-box\s*\{[^}]*overflow:\s*visible;/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-ss-wb-entry-wrap\.is-expanded > \.snap-ss-wb-row\s*\{[^}]*position:\s*sticky;/);
});
