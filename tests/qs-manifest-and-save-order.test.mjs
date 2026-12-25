import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildQuickSwitcherItems } from '../quick-switcher-model.js';

const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
const baseStyleSrc = readFileSync(new URL('../drawer-base-style.js', import.meta.url), 'utf8');
const cardStyleSrc = readFileSync(new URL('../drawer-card-style.js', import.meta.url), 'utf8');
const polishSrc = readFileSync(new URL('../chrono-polish-style.js', import.meta.url), 'utf8');
const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');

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
});

test('quick switcher top bar has + 保存 button and elastic 160ms closeTimer', () => {
  const saveIdx = qsSrc.indexOf('class="snap-qs-save-btn" data-qs-action="save"');
  const fullIdx = qsSrc.indexOf('class="snap-qs-full-btn" data-qs-action="full"');
  assert.ok(saveIdx > 0 && saveIdx < fullIdx);
  assert.match(qsSrc, /let closeTimer = null;/);
  assert.match(qsSrc, /window\.clearTimeout\(closeTimer\)/);
  assert.match(qsSrc, /\}, 160\);/);
  assert.match(polishSrc, /\.snap-qs-panel\.from-left\s*\{[^}]*transform-origin:\s*top left;[^}]*scale\(0\.92\)/);
  assert.match(polishSrc, /\.snap-qs-panel\.from-right\s*\{[^}]*transform-origin:\s*top right;[^}]*scale\(0\.92\)/);
});

test('floating ball drag uses pure GPU translate3d without mutating left/top/.is-right in pointermove', () => {
  const moveStart = drawerSrc.indexOf("elEar.addEventListener('pointermove'");
  const moveEnd = drawerSrc.indexOf('function finishEarDrag', moveStart);
  const moveBlock = drawerSrc.slice(moveStart, moveEnd);
  assert.match(moveBlock, /elEar\.style\.transform = `translate3d\(/);
  assert.doesNotMatch(moveBlock, /elEar\.style\.left\s*=/);
  assert.doesNotMatch(moveBlock, /elEar\.style\.top\s*=/);
  assert.doesNotMatch(moveBlock, /elEar\.classList\.toggle\('is-right'/);
  assert.match(baseStyleSrc, /will-change:\s*transform;/);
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
  assert.match(indexSrc, /function openSaveAvatarModal/);
  assert.match(indexSrc, /if \(act === 'avatars'\)/);
  assert.match(indexSrc, /if \(bg\) d\.scope\.background = true;/);
});
