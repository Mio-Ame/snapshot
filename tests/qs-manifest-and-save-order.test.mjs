import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildQuickSwitcherItems } from '../quick-switcher-model.js';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
const cardStyleSrc = readFileSync(new URL('../drawer-card-style.js', import.meta.url), 'utf8');
const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
const workflowSrc = readFileSync(new URL('../snapshot-workflow.js', import.meta.url), 'utf8');
const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');

test('quick switcher includes full manifest items (preset, persona, books, regex, API, reasoning, theme) without hiding', () => {
  const store = {
    snapshots: [
      {
        id: 'snap_full',
        name: 'Gemini 测试方案',
        scope: {
          preset: true,
          persona: true,
          worldbooks: true,
          regex: true,
          api: true,
          reasoning: true,
          theme: true,
        },
        preset: { name: 'Gemini-v0' },
        persona: { avatarId: 'u1.png', name: '程以窈', description: 'desc' },
        worldbooks: { entries: { A: { 1: true }, B: { 2: true } } },
        regex: { global: { r1: true, r2: true }, character: {}, preset: {} },
        api: { model: 'gemini-2.5' },
        reasoning: { name: '默认推理' },
        theme: { name: '浅雾' },
      },
    ],
    bindings: { characters: {} },
    timelines: {},
  };

  const model = buildQuickSwitcherItems({ store });
  assert.equal(model.schemeItems.length, 1);
  const item = model.schemeItems[0];
  assert.match(item.subtitle, /预设 · Gemini-v0/);
  assert.match(item.subtitle, /人设 · 程以窈/);
  assert.match(item.subtitle, /2 本书/);
  assert.match(item.subtitle, /2 正则/);
  assert.match(item.subtitle, /API/);
  assert.ok(Array.isArray(item.manifestItems) && item.manifestItems.length >= 5);
  assert.deepEqual(item.previewLines, [
    '人设：程以窈',
    '预设：Gemini-v0',
    '推理：默认推理',
    'API：gemini-2.5',
    '世界书 2 本 · 正则 2 条',
    '主题：浅雾',
  ]);
});

test('quick switcher preview respects saved scopes and counts scoped and legacy entries', () => {
  const { schemeItems } = buildQuickSwitcherItems({ store: { snapshots: [
    {
      id: 'current',
      scope: { persona: false, api: true, globalWorldbooks: true, regex: true, theme: true, background: true, helperScripts: true, avatars: true, charVersion: true, greeting: true },
      persona: { name: 'Excluded persona' },
      api: { profileName: 'Profile', model: 'other/model', key: 'ignore' },
      worldbooks: { global: ['A', 'B'], entries: { B: {} } },
      regex: { global: { r1: true, r2: false }, character: { r1: false }, preset: {} },
      theme: '浅雾',
      background: { kind: 'chat', name: 'Clouds' },
      helperScripts: { global: { script: true } },
      avatars: { char: { blobKey: 'avatar' } },
      charVersion: { id: 'version' },
      greeting: 0,
      note: '  场景备注  ',
    },
    {
      id: 'legacy',
      preset: { name: 'Old preset' },
      worldbooks: { globalBooks: ['A'], charPrimary: 'B', charAdditional: ['C', 'A'] },
      regex: { enabledIds: ['old'] },
      themeName: 'Legacy theme',
    },
    {
      id: 'disabled',
      scope: { worldbooks: true, charWorldbooks: false, globalWorldbooks: false, regex: false },
      worldbooks: { global: ['A'] },
      regex: { global: { r1: true } },
    },
  ] } });
  const preview = id => schemeItems.find(item => item.id === id).previewLines;
  assert.deepEqual(preview('current'), [
    'API：Profile', '世界书 2 本 · 正则 1/3 条', '主题：浅雾', '背景：Clouds',
    '附带：助手脚本 · 专属头像(角色) · 角色设定 · 开场白', '备注：场景备注',
  ]);
  assert.deepEqual(preview('legacy'), ['预设：Old preset', '世界书 3 本 · 正则 1 条', '主题：Legacy theme']);
  assert.deepEqual(preview('disabled'), ['完整配置方案']);
});

test('quick switcher top bar has + 保存 button and elastic 160ms closeTimer', () => {
  const saveIdx = qsSrc.indexOf('class="snap-qs-save-btn" data-qs-action="save"');
  const fullIdx = qsSrc.indexOf('class="snap-qs-full-btn" data-qs-action="full"');
  assert.ok(saveIdx > 0 && saveIdx < fullIdx);
  assert.match(qsSrc, /let closeTimer = null;/);
  assert.match(qsSrc, /window\.clearTimeout\(closeTimer\)/);
  assert.match(qsSrc, /\}, 160\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-panel\.from-left\s*\{[^}]*transform-origin:\s*top left;[^}]*scale\(0\.92\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-qs-panel\.from-right\s*\{[^}]*transform-origin:\s*top right;[^}]*scale\(0\.92\)/);
});

test('floating ball uses the same left and top coordinates during drag and snap', () => {
  const launcher = readFileSync(new URL('../floating-launcher.js', import.meta.url), 'utf8');
  assert.match(launcher, /left: var\(--chrono-launcher-x, 10px\);\s*top: var\(--chrono-launcher-y, 10px\);/);
  assert.match(launcher, /const position = drag\?\.position \?\? snapPosition/);
  assert.match(launcher, /function syncPosition[^}]*if \(isBallCaptured\(el\)\) return;/);
  assert.doesNotMatch(launcher, /\b(?:translate|transform):|\btranslate[3dXY]*\(|[.]is-(?:peek|half|idle|right|left)\b/);
  assert.match(launcher, /Math\.hypot\(dx, dy\) < 5/);
  assert.match(launcher, /setPointerCapture\(ev.pointerId\)/);
  assert.match(launcher, /'pointerup', 'pointercancel', 'lostpointercapture'/);
});

test('save subpage uses 2-line inline tile subtitles, no redundant bottom rows, and inline modal actions', () => {
  assert.match(cardStyleSrc, /\.snap-scope-tile:last-child:nth-child\(odd\)\s*\{\s*grid-column:\s*1 \/ -1;/);
  assert.match(cardStyleSrc, /\.snap-scope-text\s*\{/);
  assert.match(cardStyleSrc, /\.snap-scope-sub\s*\{/);
  assert.match(cardStyleSrc, /\.snap-scope-sub-btn\s*\{/);
  assert.match(subpagesSrc, /export function buildScopeTileSubtitle/);
  assert.match(subpagesSrc, /data-ss-tile-action="/);
  assert.doesNotMatch(subpagesSrc, /id="snap-ss-live-preview"/);
  assert.doesNotMatch(subpagesSrc, /本次将保存/);
  assert.doesNotMatch(subpagesSrc, /snap-ss-media-row/);
  assert.doesNotMatch(subpagesSrc, /snap-ss-avatar-section/);
  assert.doesNotMatch(subpagesSrc, /不切换主题/);
  assert.doesNotMatch(subpagesSrc, /不切换背景/);
  assert.match(workflowSrc, /function openSaveAvatarModal/);
  assert.match(subpageActionsSrc, /if \(act === 'avatars'\)/);
  assert.match(subpageActionsSrc, /if \(bg\) d\.scope\.background = true;/);
});
