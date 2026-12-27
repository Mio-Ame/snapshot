import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  captureHelperScriptStates,
  collectRuntimeLocalHelperScripts,
  countHelperScripts,
} from '../tavern-helper-scripts.js';

test('countHelperScripts counts global and local enabled scripts accurately', () => {
  const counts = countHelperScripts({
    global: [
      { id: 'g1', name: 'G1', enabled: true },
      { id: 'g2', name: 'G2', enabled: false },
    ],
    local: [
      { id: 'l1', name: 'L1', enabled: true },
      { id: 'l2', name: 'L2', enabled: true },
      { id: 'l3', name: 'L3', enabled: false },
    ],
  });
  assert.deepEqual(counts, {
    on: 3,
    total: 5,
    globalOn: 1,
    globalTotal: 2,
    localOn: 2,
    localTotal: 3,
  });
});

test('collectRuntimeLocalHelperScripts collects and dedupes character and preset scripts from TavernHelper runtime', () => {
  const mockTh = {
    getScriptTrees({ type }) {
      if (type === 'character') {
        return [{ type: 'folder', id: 'f1', name: '角色脚本', scripts: [{ id: 'c1', name: '状态栏', enabled: true }] }];
      }
      if (type === 'preset') {
        return [{ id: 'p1', name: '预设助手', enabled: false }];
      }
      return [];
    },
    getScripts({ type }) {
      if (type === 'character') {
        return [{ id: 'c1', name: '状态栏', enabled: true }, { id: 'c2', name: '补充脚本', enabled: true }];
      }
      return [];
    },
  };
  const list = collectRuntimeLocalHelperScripts(mockTh);
  assert.equal(list.length, 3);
  assert.deepEqual(list.map(x => x.id), ['c1', 'p1', 'c2']);
  assert.equal(list[0].folderName, '角色脚本');
});

test('captureHelperScriptStates preserves edited draft states accurately', () => {
  const draft = {
    global: [
      { id: 'g1', name: '全局A', enabled: false },
      { id: 'g2', name: '全局B', enabled: true },
    ],
    local: [
      { id: 'l1', name: '局部A', enabled: true },
    ],
  };
  const saved = captureHelperScriptStates(draft);
  assert.deepEqual(saved.global, { g1: false, g2: true });
  assert.deepEqual(saved.local, { l1: true });
  assert.equal(saved.names.global.g1, '全局A');
  assert.equal(saved.names.local.l1, '局部A');
});

test('Batch 4 wiring: draft-only saveSnapshot editing, helperScriptsDraft capture, 60+80 pagination & detail fold controls', () => {
  const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const actSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  const detSrc = readFileSync(new URL('../snapshot-detail-actions.js', import.meta.url), 'utf8');
  const wfSrc = readFileSync(new URL('../snapshot-workflow.js', import.meta.url), 'utf8');
  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');

  // api.js: local runtime fallback + draft capture overrides
  assert.match(apiSrc, /collectRuntimeLocalHelperScripts\(window\.TavernHelper\)/);
  assert.match(apiSrc, /opts\.helperScriptsDraft/);
  assert.match(apiSrc, /opts\.worldbookEntryOverrides/);

  // snapshot-workflow.js: initializes helperScriptsDraft and bookEntryOverrides
  assert.match(wfSrc, /helperScriptsDraft,/);
  assert.match(wfSrc, /bookEntryOverrides:\s*\{\}/);
  assert.match(wfSrc, /bookEntryLimits:\s*\{\}/);

  // subpages.js: real helperScripts subtitle count + collapsible card + 60/80 pagination + detail fold/onlyOn buttons
  assert.doesNotMatch(subSrc, /Array\.isArray\(state\?\.helperScripts\)/);
  assert.match(subSrc, /id="snap-ss-hs-card"/);
  assert.match(subSrc, /id="snap-ss-hs-search"/);
  assert.match(subSrc, /id="snap-ss-wb-collapse-all"/);
  assert.match(subSrc, /data-ss-wb-book-batch="on"/);
  assert.match(subSrc, /data-ss-wb-more=/);
  assert.match(subSrc, /data-ss-wb-more-all=/);
  assert.match(subSrc, /id="snap-vs-pr-only-on"/);
  assert.match(subSrc, /id="snap-vs-pr-fold-all"/);
  assert.match(subSrc, /id="snap-vs-wb-fold-all"/);
  assert.match(subSrc, /id="snap-vs-rg-fold-all"/);

  // drawer-subpage-actions.js: worldbook entry toggle does NOT call Host.toggleWorldbookEntry
  const swBlock = actSrc.match(/const wbEntrySw[\s\S]*?return;\s*\}/)?.[0] || '';
  assert.doesNotMatch(swBlock, /Host\.toggleWorldbookEntry/);
  assert.match(swBlock, /d\.bookEntryOverrides/);
  assert.match(actSrc, /helperScriptsDraft:\s*d\.helperScriptsDraft/);
  assert.match(actSrc, /worldbookEntryOverrides:\s*d\.bookEntryOverrides/);

  // snapshot-detail-actions.js: fold-all & onlyOn handlers
  assert.match(detSrc, /#snap-vs-wb-fold-all/);
  assert.match(detSrc, /#snap-vs-pr-only-on/);
  assert.match(detSrc, /#snap-vs-pr-fold-all/);
  assert.match(detSrc, /#snap-vs-rg-fold-all/);

  // index.js: IME search includes snap-ss-hs-search
  assert.match(idxSrc, /'snap-ss-hs-search'/);
});
