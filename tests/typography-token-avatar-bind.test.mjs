import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildSchemeManifestRows, createEmptyStore, sanitizeStore } from '../core.js';
import { buildSkinCssVars } from '../skin.js';
import { formatChatTimestampShort } from '../chat-preview.js';
import { DRAWER_BASE_STYLE } from '../drawer-base-style.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';
import { DRAWER_CONTROL_STYLE } from '../drawer-control-style.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

test('global --chrono-fs-* typography scale, zero 700 weight in polish & clean accent-rgb shadows', () => {
  for (const token of [
    '--chrono-fs-page-title: 14.5px',
    '--chrono-fs-section: 12.5px',
    '--chrono-fs-item: 13px',
    '--chrono-fs-body: 12.5px',
    '--chrono-fs-control: 12px',
    '--chrono-fs-meta: 11.5px',
    '--chrono-fs-micro: 11px',
    '--chrono-accent-rgb:',
  ]) {
    assert.ok(DRAWER_BASE_STYLE.includes(token), `missing ${token}`);
  }
  assert.doesNotMatch(CHRONO_POLISH_STYLE, /font-weight:\s*700/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-chip\.active\s*\{[^}]*box-shadow:\s*none\s*!important;/);
  assert.doesNotMatch(DRAWER_CONTROL_STYLE, /rgba\(78,\s*110,\s*129,\s*0\.20\)/);

  const skin = buildSkinCssVars({ appearanceMode: 'light', ambientColor: '#b57c8a', useAmbientEngine: true });
  assert.ok(skin.vars['--chrono-accent-rgb']);
  assert.doesNotMatch(skin.vars['--snap-cta-shadow'], /rgba\(0,\s*0,\s*0/);
});

test('formatChatTimestampShort converts ISO dates and Bind Chat enforces anti-collision + independent scroll + no footer', () => {
  const formatted = formatChatTimestampShort('2026-12-24T16:24:00.415Z');
  assert.match(formatted, /^\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.equal(formatChatTimestampShort('12-24 16:24'), '12-24 16:24');
  assert.equal(formatChatTimestampShort(''), '');

  assert.match(DRAWER_CARD_STYLE, /\.snap-chat-top-row\s*\{[^}]*align-items:\s*center;[^}]*justify-content:\s*space-between;/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-bind-action-btn[\s\S]*?\{[^}]*flex-shrink:\s*0;[^}]*white-space:\s*nowrap;[^}]*border-radius:\s*999px;/);
  assert.match(DRAWER_CARD_STYLE, /\.snap-chat-preview-box\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const bindFn = subSrc.match(/export function renderBindSnapshotSubpage[\s\S]*?\n\}/)?.[0] || '';
  assert.match(bindFn, /shell\.elSubFoot\.hidden = true;/);
  assert.doesNotMatch(bindFn, /完成/);
});

test('Home filter button logic, Save Scheme WB pill copy, Temp Avatars & zero wardrobe/greeting copy', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  const tempAvatarSrc = readFileSync(new URL('../temp-avatar-actions.js', import.meta.url), 'utf8');
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');

  assert.match(tabsSrc, /export function shouldRenderHomeFilterBtn\(snapsCount, groupCount\)[\s\S]*?Number\(snapsCount\) > 1 && Number\(groupCount\) > 0/);
  assert.match(tabsSrc, /ICONS\.filter/);
  assert.match(tabsSrc, /筛选维度与全部分组/);
  assert.match(subSrc, /已开 \$\{onCount\}\/\$\{totalCount\}/);
  assert.match(subSrc, /isBookExp \? '收起' : '条目'/);
  assert.match(subpageActionsSrc, /已开 \$\{onCnt\}\/\$\{cached\.length\}/);

  assert.doesNotMatch(tempAvatarSrc, /衣柜|衣橱/);
  assert.doesNotMatch(subpageActionsSrc, /衣柜|衣橱/);
  assert.doesNotMatch(subSrc, /衣柜|衣橱/);

  // Standalone temp avatar persistence & Scheme Detail direct modal trigger
  const store = sanitizeStore({
    settings: { tempAvatars: { char: { 'c1.png': { blobKey: 'temp_avatar:1', name: 'AU' } }, user: {} } },
  });
  assert.deepEqual(store.settings.tempAvatars.char['c1.png'], { blobKey: 'temp_avatar:1', name: 'AU' });
  assert.deepEqual(createEmptyStore().settings.tempAvatars, { char: {}, user: {} });
  assert.match(subSrc, /data-vs-open-avatar-modal="1"/);
  assert.match(tempAvatarSrc, /function openTempAvatarModal/);

  // Zero greeting save option in Save Scheme, Edit Meta, and Scheme Manifest
  assert.doesNotMatch(subSrc, /绑定当前开场白|用此开场白新建对话|\['greeting', '开场白'/);
  const manifest = buildSchemeManifestRows({ scope: { greeting: true }, greeting: 0 });
  assert.equal(manifest.find(r => r.id === 'greeting'), undefined);
});
