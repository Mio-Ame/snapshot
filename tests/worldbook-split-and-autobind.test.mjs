import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildSchemeManifestRows,
  computeSuggestedBindMode,
  resolveWorldbookScopes,
  sanitizeStore,
  toggleDraftDimensionOff,
} from '../core.js';

test('resolveWorldbookScopes handles legacy worldbooks boolean and new split flags', () => {
  // Legacy scheme with only worldbooks: true/false
  assert.deepEqual(resolveWorldbookScopes({ worldbooks: true }), {
    charWorldbooks: true,
    globalWorldbooks: true,
    any: true,
  });
  assert.deepEqual(resolveWorldbookScopes({ worldbooks: false }), {
    charWorldbooks: false,
    globalWorldbooks: false,
    any: false,
  });
  assert.deepEqual(resolveWorldbookScopes({}), {
    charWorldbooks: false,
    globalWorldbooks: false,
    any: false,
  });

  // New split flags
  assert.deepEqual(resolveWorldbookScopes({ charWorldbooks: true, globalWorldbooks: false }), {
    charWorldbooks: true,
    globalWorldbooks: false,
    any: true,
  });
  assert.deepEqual(resolveWorldbookScopes({ charWorldbooks: false, globalWorldbooks: true }), {
    charWorldbooks: false,
    globalWorldbooks: true,
    any: true,
  });
  assert.deepEqual(resolveWorldbookScopes({ charWorldbooks: true, globalWorldbooks: true }), {
    charWorldbooks: true,
    globalWorldbooks: true,
    any: true,
  });
  assert.deepEqual(resolveWorldbookScopes({ charWorldbooks: false, globalWorldbooks: false, worldbooks: true }), {
    charWorldbooks: false,
    globalWorldbooks: false,
    any: false,
  });

  // sanitizeStore preserves explicit split flags & compat worldbooks flag
  const cleaned = sanitizeStore({
    snapshots: [{
      id: 's1',
      name: '仅角色书方案',
      scope: { charWorldbooks: true, globalWorldbooks: false, worldbooks: true },
      worldbooks: {
        global: null,
        char: { primary: '角色主书', additional: [] },
        chat: null,
        entries: { 角色主书: { '1': true } },
      },
    }],
  });
  assert.equal(cleaned.snapshots[0].scope.charWorldbooks, true);
  assert.equal(cleaned.snapshots[0].scope.globalWorldbooks, false);
  assert.equal(cleaned.snapshots[0].scope.worldbooks, true);

  // buildSchemeManifestRows summarizes split scopes clearly
  const rows = buildSchemeManifestRows(cleaned.snapshots[0]);
  const wbRow = rows.find(r => r.id === 'worldbooks');
  assert.match(wbRow.value, /仅角色 1 本/);

  // toggleDraftDimensionOff syncs compat flag
  const draft = { scope: { worldbooks: true, charWorldbooks: true, globalWorldbooks: false }, worldbooks: { entries: {} } };
  toggleDraftDimensionOff(draft, 'charWorldbooks');
  assert.equal(draft.scope.charWorldbooks, false);
  assert.equal(draft.scope.worldbooks, false);
  assert.equal(draft.worldbooks, null);
});

test('computeSuggestedBindMode derives smart default across chat/non-chat scenarios', () => {
  const inCharState = {
    charInfo: { id: 'c1', name: '方祁洛' },
    charWorldbooks: { primary: '方祁洛主书', additional: ['附加书'] },
    chatWorldbook: '聊天书',
  };

  // Not in character chat -> none
  assert.equal(computeSuggestedBindMode({ charInfo: { id: '' } }, { scope: { charVersion: true, charWorldbooks: true } }), 'none');

  // In char chat with charVersion -> char
  assert.equal(computeSuggestedBindMode(inCharState, { scope: { charVersion: true }, selectedBooks: [] }), 'char');

  // In char chat with charWorldbooks -> char
  assert.equal(computeSuggestedBindMode(inCharState, { scope: { charWorldbooks: true }, selectedBooks: [] }), 'char');

  // In char chat with a character/chat book manually selected -> char
  assert.equal(computeSuggestedBindMode(inCharState, { scope: { globalWorldbooks: true }, selectedBooks: ['聊天书'] }), 'char');

  // In char chat with only general preset/global book -> none
  assert.equal(computeSuggestedBindMode(inCharState, { scope: { preset: true, globalWorldbooks: true }, selectedBooks: ['全局文风'] }), 'none');
});

test('scheme detail polish wiring: 编辑清单, 原版设定/人设, jump scroll, preserveScroll, split scopes & auto-bind UI', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /编辑清单/);
  assert.match(subSrc, /更多角色设定/);
  assert.match(subSrc, /data-vs-tab="charver"/);
  assert.match(subSrc, /data-vs-tab="persona"/);
  assert.match(subSrc, /\['charWorldbooks', '角色世界书', 'book'\]/);
  assert.match(subSrc, /\['globalWorldbooks', '全局世界书', 'globe'\]/);
  assert.match(subSrc, /data-ss-bind-mode="char"/);

  const detailActionsSrc = readFileSync(new URL('../snapshot-detail-actions.js', import.meta.url), 'utf8');
  const tokenStatsSrc = readFileSync(new URL('../drawer-token-stats.js', import.meta.url), 'utf8');
  const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  assert.match(detailActionsSrc, /t\.closest\('#snap-vs-pick-char-inline-btn'\)/);
  assert.match(detailActionsSrc, /snap-vs-persona-editor/);
  assert.match(tokenStatsSrc, /subBody\.scrollTop = Math\.max\(0, subBody\.scrollTop \+ delta\)/);
  assert.match(subpageActionsSrc, /assignCharacterBinding\(state\.store\.bindings, state\.charInfo\.id, snap\.id\)/);
  assert.match(subpageActionsSrc, /assignChatBinding\(state\.store\.bindings, state\.chatId, snap\.id/);
});
