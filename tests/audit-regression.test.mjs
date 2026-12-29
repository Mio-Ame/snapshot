import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatActionError, formatUserError } from '../core.js';
import { createAvatarOverlayController } from '../avatar-wardrobe.js';

test('formatUserError & formatActionError surface concrete readable causes without swallowing errors', () => {
  assert.match(formatUserError(new TypeError('Load failed')), /网络或酒馆接口连接异常/);
  assert.match(formatUserError(new Error('QuotaExceededError: storage full')), /本地存储空间不足/);
  assert.match(formatUserError(new Error('Cannot read properties of undefined (reading foo)'), '默认提示'), /Cannot read properties of undefined/);
  assert.equal(formatUserError(new Error('未找到目标角色卡')), '未找到目标角色卡');
  assert.equal(formatUserError(null, '自定义兜底'), '自定义兜底');
  assert.match(formatActionError('加载方案列表', new Error('IDB transaction aborted')), /^加载方案列表失败：/);
});

test('chrono-db.js recovers from iOS WebKit closed connection and uses atomic coalesced writes', () => {
  const src = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
  assert.match(src, /db\.onclose\s*=\s*\(\)\s*=>\s*resetChronoDb\(\)/);
  assert.match(src, /db\.onversionchange/);
  assert.match(src, /isClosedConnectionError/);
  assert.match(src, /db\.transaction\(CHRONO_STORES,\s*'readwrite'\)/);
  assert.match(src, /pendingHeavyPayloads/);
});

test('P0/P1 source contracts: activeBook clears drafts, tokenSeq split, CHAT_CHANGED named, save-preset hidden when clean', () => {
  const idx = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const tokenStatsSrc = readFileSync(new URL('../drawer-token-stats.js', import.meta.url), 'utf8');
  const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  const tabs = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const listAct = readFileSync(new URL('../list-tab-actions.js', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
  const vd = readFileSync(new URL('../version-diff-modal.js', import.meta.url), 'utf8');

  assert.match(idx, /function setActiveBook\(/);
  assert.match(tokenStatsSrc, /let liveTokenSeq = 0;/);
  assert.match(tokenStatsSrc, /let snapTokenSeq = 0;/);
  assert.match(idx, /let tabSwitchSeq = 0;/);
  assert.match(idx, /const onChatChanged = \(\) =>/);
  assert.match(idx, /removeListener\?\.\(event_types\.CHAT_CHANGED,\s*onChatChanged\)/);
  assert.match(subpageActionsSrc, /if \(d\.type === 'charDiff'\) return;/);

  assert.match(tabs, /id="snap-pr-save-preset-btn"[\s\S]*?\$\{dirtyCount > 0 \? '' : 'hidden disabled'\}/);
  assert.match(tabs, /key:\s*'wbEntries'/);

  assert.match(listAct, /state\.presetEntryDrafts\?\.clear\?\.\(\)/);
  assert.match(listAct, /clearPresetDirty\(\)/);

  assert.match(api, /store\.worldbookCombos = clean\.worldbookCombos;/);
  assert.match(vd, /const sideSlice = diff\.sideRows\.slice\(0,\s*unifiedLimit\)/);
});

test('avatar-wardrobe setSlotOverride ignores stale async blob loads when superseded', async () => {
  let resolveFirst;
  let calls = 0;
  const ctrl = createAvatarOverlayController({
    getHostContext: () => ({ charId: 'char-a', userId: 'user-a' }),
    loadBlob: async key => {
      calls += 1;
      if (key === 'slow') {
        return new Promise(r => { resolveFirst = r; });
      }
      return null;
    },
  });
  const p1 = ctrl.setSlotOverride('char', 'slow', 'char-a');
  const p2 = ctrl.setSlotOverride('char', 'fast-empty', 'char-a');
  await p2;
  resolveFirst(new Blob(['img']));
  await p1;
  assert.equal(calls, 2);
  assert.equal(ctrl.hasActive(), false);
});

test('native-tavern-ui avatar blanking: drains MutationObserver records, ignores Chrono-managed mutations, allows multi-page in-place filtering, dedupes renders, and uses eager/async img loading', () => {
  const src = readFileSync(new URL('../native-tavern-ui.js', import.meta.url), 'utf8');
  assert.match(src, /userObs\?\.takeRecords\?\.\(\)/);
  assert.match(src, /charObs\?\.takeRecords\?\.\(\)/);
  assert.match(src, /hasExternalListMutation\(records\)/);
  assert.doesNotMatch(src, /matched\.length <= pageSize/);
  assert.match(src, /canUseInPlaceNativeNodes/);
  assert.match(src, /chronoRenderSig/);
  assert.doesNotMatch(src, /loading=["']lazy["']/);
  assert.match(src, /setAttribute\?\.\('loading', 'eager'\)/);
  assert.match(src, /setAttribute\?\.\('decoding', 'async'\)/);
});

test('iOS WebKit immediate/paginated avatar views avoid loading="lazy" decoding="sync"', () => {
  for (const rel of ['../card-tabs.js', '../dashboard.js', '../glass-selector.js', '../subpages.js']) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /loading="lazy" decoding="sync"/, `${rel} should not use loading="lazy" decoding="sync"`);
  }
});
