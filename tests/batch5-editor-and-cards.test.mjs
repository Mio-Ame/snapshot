import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  estimateTextTokens,
  formatCounterText,
  isTextDirty,
} from '../fullscreen-text-editor.js';
import {
  buildCharWorldbookSelectorConfig,
  buildSnapshotSelectorItemsWithManifest,
  buildTwoCharCompareModel,
  renderCharBoundBooksHtml,
  renderCharSeriesSectionHtml,
  renderCharTagsAndNoteSectionsHtml,
} from '../card-series-and-books.js';
import { BATCH5_EDITOR_CARD_POLISH_CSS } from '../styles/batch5-editor-card-polish.js';

test('Batch 5: fullscreen-text-editor pure helpers (dirty check & char/token counter)', () => {
  assert.equal(isTextDirty('abc', 'abc'), false);
  assert.equal(isTextDirty('abc ', 'abc'), true);
  assert.ok(estimateTextTokens('你好世界 hello world') >= 4);
  assert.match(formatCounterText('你好世界'), /4 字/);
  assert.match(formatCounterText('你好世界'), /~\d+ Token/);
});

test('Batch 5: fullscreen editor enforces no box-in-box, dirty-only save, two-step glass leave guard & visualViewport', () => {
  const fteSrc = readFileSync(new URL('../fullscreen-text-editor.js', import.meta.url), 'utf8');
  assert.match(fteSrc, /visualViewport/);
  assert.match(fteSrc, /snap-fte-textarea/);
  assert.match(fteSrc, /snap-fte-confirm-bar/);
  assert.doesNotMatch(fteSrc, /window\.confirm|window\.alert|window\.prompt/);
  assert.match(BATCH5_EDITOR_CARD_POLISH_CSS, /\.snap-fte-textarea\s*\{[\s\S]*border:\s*none\s*!important/);
  assert.match(BATCH5_EDITOR_CARD_POLISH_CSS, /\.snap-fte-textarea\s*\{[\s\S]*box-shadow:\s*none\s*!important/);
  assert.match(BATCH5_EDITOR_CARD_POLISH_CSS, /\.snap-greet-zoom-sheet\s*\{[\s\S]*--vh-visual/);
});

test('Batch 5: #24 default entry snapshot selector includes manifestHtml pills (preset/wb/persona/theme)', () => {
  const snapshots = [
    {
      id: 's1',
      name: '古风夜景',
      group: '日常',
      scope: { preset: true, worldbooks: true, persona: true, theme: true },
      preset: { name: 'Claude 3.7' },
      worldbooks: { global: ['主书A'], charPrimary: '附加B' },
      persona: { name: '阿晴' },
      theme: { name: '月白' },
    },
  ];
  const items = buildSnapshotSelectorItemsWithManifest(snapshots, { snapshots, bindings: { characters: {}, chats: {} } });
  assert.equal(items.length, 1);
  assert.match(items[0].manifestHtml, /snap-selector-manifest/);
  assert.match(items[0].manifestHtml, /Claude 3\.7/);
  assert.match(items[0].manifestHtml, /2 本/);
  assert.match(items[0].manifestHtml, /阿晴/);
  assert.match(items[0].manifestHtml, /月白/);
});

test('Batch 5: #26/#27/#32 char bound books use neutral 解绑 button & worldbook selector enables pageSize + groups + 2-line display', () => {
  const html = renderCharBoundBooksHtml('c1', { primary: '主书A', additional: ['附加B'] });
  assert.match(html, /data-char-wb-unbind="c1">解绑/);
  assert.match(html, /data-char-wb-remove="c1" data-book="附加B"[^>]*>解绑/);
  assert.doesNotMatch(html, /class="snap-icon-btn"[^>]*data-char-wb-remove/);

  const cfg = buildCharWorldbookSelectorConfig({
    primary: true,
    current: { primary: '主书A', additional: [] },
    worldbookNames: ['主书A', 'wbo_favorites_store', '角色X_设定集'],
    store: { wbGroups: { 主书A: '主线' }, wbTags: { 主书A: ['常用'] } },
    activeBook: '主书A',
    characters: [{ id: 'c1', name: '方祁洛', details: { primaryWorldbook: '角色X_设定集' } }],
    onSelect: () => {},
  });
  assert.equal(cfg.showPageSize, true);
  assert.ok(!cfg.items.some(i => i.id === 'wbo_favorites_store'));
  const boundItem = cfg.items.find(i => i.id === '角色X_设定集');
  assert.ok(boundItem);
  assert.match(boundItem.label || boundItem.name || '', /方祁洛/);
  assert.match(boundItem.subtitle || '', /角色X_设定集/);
});

test('Batch 5: two-char comparison model compares description, greetings, and worldbooks', () => {
  const model = buildTwoCharCompareModel(
    { id: 'c1', name: '方祁洛 [原版]' },
    { description: '第一行\n原版设定', firstMes: '你好，原版。', alternateGreetings: ['备选1'], primaryWorldbook: '书A', additionalWorldbooks: ['书B'] },
    { id: 'c2', name: '方祁洛 [现代]' },
    { description: '第一行\n现代设定', firstMes: '你好，现代。', alternateGreetings: [], primaryWorldbook: '书A', additionalWorldbooks: ['书C'] },
  );
  assert.ok(Array.isArray(model.items) && model.items.length >= 5);
  assert.ok(model.items.some(i => i.id === 'desc' && i.status === 'diff'));
  assert.ok(model.items.some(i => i.id === 'greet:0' && i.status === 'diff'));
  assert.ok(model.items.some(i => i.id === 'worldbooks' && i.status === 'diff'));
  assert.ok(model.counts.changed >= 3);
});

test('Batch 5: #28/#29/#30/#31 series hint 2-row strip, peer avatar+compare+解绑, and split 标签/备注 with bound/unbound states', () => {
  const state = {
    characters: [
      { id: 'c1', name: '方祁洛', avatar: 'a.png', series: '方祁洛', tags: ['古风'], note: '测试备注' },
      { id: 'c2', name: '方祁洛', avatar: 'b_modern.png', fileName: '方祁洛_现代', series: '方祁洛', tags: [], note: '' },
      { id: 'c3', name: '方祁洛 [校园]', avatar: 'c.png', series: '', tags: [], note: '' },
    ],
    store: {
      charMeta: { c1: { series: '方祁洛', versionLabel: '原版' }, c2: { series: '方祁洛', versionLabel: '现代' } },
      charTags: ['古风', '现代'],
    },
    ignoredSeriesHints: {},
  };
  const seriesHtml = renderCharSeriesSectionHtml(state, state.characters[0], () => true);
  assert.match(seriesHtml, /snap-series-hint-strip/);
  assert.match(seriesHtml, /snap-series-peer-avatar/);
  assert.match(seriesHtml, /data-char-series-diff="c1" data-peer-id="c2"/);
  assert.match(seriesHtml, /data-char-unlink-series="c2"[^>]*>解绑/);

  const tnHtml = renderCharTagsAndNoteSectionsHtml(state, state.characters[0], () => true);
  assert.match(tnHtml, /data-char-fold="c1::tags"/);
  assert.match(tnHtml, /data-char-fold="c1::note"/);
  assert.match(tnHtml, /data-char-inline-tag-input="c1"/);
  assert.match(tnHtml, /snap-tag-pill active is-bound/);
  assert.match(tnHtml, /snap-tag-pill is-unbound/);
  assert.doesNotMatch(tnHtml, /同系列归组/);
});

test('Batch 5: source wiring across subpages, tabs, card-tabs, card-actions, glass-selector & popover-manager', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  const peSrc = readFileSync(new URL('../persona-editor-subpage.js', import.meta.url), 'utf8');
  const ctSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  const caSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');
  const gsSrc = readFileSync(new URL('../glass-selector.js', import.meta.url), 'utf8');
  const popSrc = readFileSync(new URL('../popover-manager.js', import.meta.url), 'utf8');

  assert.doesNotMatch(subSrc, /User 人设 · \$\{escapeHtml/);
  assert.match(subSrc, /__live__/);
  assert.match(tabsSrc, /data-wb-fullscreen=/);
  assert.match(tabsSrc, /data-pr-fullscreen=/);
  assert.match(peSrc, /snap-pe-desc-fullscreen/);
  assert.match(ctSrc, /data-char-desc-fullscreen=/);
  assert.match(ctSrc, /data-char-cold-fullscreen=/);
  assert.match(ctSrc, /data-p-desc-fullscreen=/);
  assert.match(ctSrc, /charVersions\.length >= 1/);
  assert.match(caSrc, /buildSnapshotSelectorItemsWithManifest/);
  assert.match(caSrc, /buildCharWorldbookSelectorConfig/);
  assert.match(caSrc, /actionLabel: '撤销'/);
  assert.match(gsSrc, /onPageSizeChange/);
  assert.match(gsSrc, /item\.manifestHtml/);
  assert.match(popSrc, /\.snap-fte-overlay/);
});
