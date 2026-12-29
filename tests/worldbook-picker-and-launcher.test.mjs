import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHRONO_POLISH_STYLE } from '../chrono-polish-style.js';

const pickerSrc = readFileSync(new URL('../worldbook-picker.js', import.meta.url), 'utf8');
const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
const toolbarSrc = readFileSync(new URL('../drawer-toolbar-actions.js', import.meta.url), 'utf8');
const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');

test('worldbook-picker orders filters and default sections Mounted > Favorites > Character > Other without double counting', () => {
  // Filter order: 全部 -> 已挂载 -> 已收藏 -> 最近使用 -> 角色世界书
  const idxAll = pickerSrc.indexOf("{ id: '', name: `全部 ${allItems.length}` }");
  const idxMountedFilter = pickerSrc.indexOf("{ id: '__mounted__', name: `已挂载${mountedItems.length");
  const idxFavFilter = pickerSrc.indexOf("{ id: '__favorites__', name: `已收藏${favoriteItems.length");
  const idxRecentFilter = pickerSrc.indexOf("{ id: '__recent__', name: '最近使用' }");
  const idxCharFilter = pickerSrc.indexOf("{ id: '__character_books__', name: '角色世界书' }");
  assert.ok(idxAll > 0 && idxAll < idxMountedFilter);
  assert.ok(idxMountedFilter < idxFavFilter);
  assert.ok(idxFavFilter < idxRecentFilter);
  assert.ok(idxRecentFilter < idxCharFilter);

  // Deduplicated allItems comes from baseSections (before prepending mounted/favorites)
  assert.match(pickerSrc, /const allItems = baseSections\.flatMap\(section => section\.items\);/);

  // displaySections prepends __mounted__ then __favorites__ before ...baseSections
  const secStart = pickerSrc.indexOf('const displaySections = [');
  const secBlock = pickerSrc.slice(secStart, secStart + 280);
  const posMounted = secBlock.indexOf("id: '__mounted__'");
  const posFav = secBlock.indexOf("id: '__favorites__'");
  const posBase = secBlock.indexOf('...baseSections');
  assert.ok(posMounted >= 0 && posMounted < posFav && posFav < posBase);
});

test('chrono-polish-style guards section title and fold head hover behind (hover: hover) and (pointer: fine)', () => {
  assert.match(CHRONO_POLISH_STYLE, /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.snap-bp-section-title:hover/);
  assert.match(CHRONO_POLISH_STYLE, /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.snap-root\.is-dark \.snap-bp-section-title:hover/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bp-section-title:active\s*\{/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bp-section-title:focus:not\(:focus-visible\)\s*\{/);
  assert.match(CHRONO_POLISH_STYLE, /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.snap-char-fold-head:hover/);
});

test('default launcher UI uses floating ball first in drawer and settings', () => {
  assert.match(drawerSrc, /launcherMode:\s*'ball'/);
  const launcherSrc = readFileSync(new URL('../floating-launcher.js', import.meta.url), 'utf8');
  assert.match(launcherSrc, /el.id = 'chrono-floating-ball'/);
  assert.match(launcherSrc, /el.className = 'chrono-floating-ball chrono-fab'/);
  assert.match(launcherSrc, /document.body.appendChild\(el\)/);
  assert.match(launcherSrc, /style.id = 'chrono-floating-ball-style'/);
  assert.match(launcherSrc, /z-index: 9999/);
  const ballBtnIdx = subpagesSrc.indexOf('data-launcher-mode="ball"');
  const edgeBtnIdx = subpagesSrc.indexOf('data-launcher-mode="edge"');
  const hiddenBtnIdx = subpagesSrc.indexOf('data-launcher-mode="hidden"');
  assert.ok(ballBtnIdx > 0 && ballBtnIdx < edgeBtnIdx && edgeBtnIdx < hiddenBtnIdx);
});

test('worldbook-picker filters hidden __*__ system books, uses per-group independent pagination, and persists session state', () => {
  // Hidden plugin system store books (e.g. __wbo_favorites_store__) filtered out
  assert.match(pickerSrc, /export function isSystemHiddenWorldbook\(name\)\s*\{\s*return \/\^__\.\+__\$\/\.test/);
  assert.match(pickerSrc, /const visibleWorldbooks = \(state\.worldbooks \|\| \[\]\)\.filter\(name => !isSystemHiddenWorldbook\(name\)\);/);

  // No global flatRows flattening; per-section independent pagination with bp-grp:: key
  assert.doesNotMatch(pickerSrc, /const flatRows\s*=/);
  assert.match(pickerSrc, /paginateList\(items, d\.groupPages\[sidRaw\] \|\| 1, pageSize\)/);
  assert.match(pickerSrc, /key:\s*`bp-grp::\$\{sidRaw\}`/);
  assert.match(pickerSrc, /class="snap-bp-section snap-group-box/);

  // Session state persistence (filter, query, collapsedSections, groupPages, scrollTop + rAF restore)
  assert.match(pickerSrc, /export function ensureWbPickerSession\(state\)/);
  assert.match(pickerSrc, /requestAnimationFrame\(apply\)/);
  assert.match(indexSrc, /wbPickerSession:\s*\{[\s\S]*?filter:\s*''[\s\S]*?groupPages:\s*\{\}[\s\S]*?scrollTop:\s*0/);

  // Backward-compatible subpage export preserved
  assert.match(pickerSrc, /export function renderWorldbookPickerSubpage\(/);
});

test('worldbook tab uses WBO-style inline expandable picker dropdown with unified glass cards', () => {
  assert.match(tabsSrc, /class="snap-wb-picker-anchor\b/);
  assert.match(tabsSrc, /buildInlineWorldbookPickerHtml\(state\)/);
  assert.match(toolbarSrc, /setWorldbookPickerOpen\(!state\.wbPickerOpen\)/);
  assert.match(toolbarSrc, /t\.closest\('#snap-wb-picker-dropdown'\)/);
  assert.match(indexSrc, /key\.startsWith\('bp-grp::'\)/);
  assert.match(indexSrc, /el\?\.id === 'snap-bp-inline-search'/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-bp-list \.snap-bp-section\s*\{[\s\S]*?border-radius:\s*14px;[\s\S]*?background:\s*var\(--snap-card\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-wb-picker-dropdown\s*\{[\s\S]*?max-height:\s*min\(68vh,\s*520px\);/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-wb-selector-btn\.is-open \.snap-wb-selector-chev\s*\{[\s\S]*?rotate\(180deg\)/);
  assert.match(CHRONO_POLISH_STYLE, /\.snap-wb-picker-backdrop\s*\{[\s\S]*?background:\s*transparent;/);
});

test('Task 2: recent worldbooks enforce LRU cap 25, legacy string compat, zombie pruning, and write throttle', async () => {
  const {
    MAX_RECENT_WORLDBOOKS,
    normalizeRecentWorldbookRecords,
    pruneRecentWorldbookRecords,
    upsertRecentWorldbookRecord,
  } = await import('../core.js');

  assert.equal(MAX_RECENT_WORLDBOOKS, 25);

  // Legacy plain-string array + mixed object records -> normalized { name, ts }
  const normalized = normalizeRecentWorldbookRecords(['BookA', { name: 'BookB', ts: 1234 }, 'BookA', '']);
  assert.deepEqual(normalized, [
    { name: 'BookA', ts: 0 },
    { name: 'BookB', ts: 1234 },
  ]);

  // Lazy pruning drops deleted/renamed zombie books
  const pruned = pruneRecentWorldbookRecords(['LegacyBook', 'DeletedZombie'], ['LegacyBook', 'FreshBook']);
  assert.deepEqual(pruned, [{ name: 'LegacyBook', ts: 0 }]);

  // Insert 30 distinct books -> hard cap at 25, newest at index 0
  let recents = [];
  for (let i = 1; i <= 30; i += 1) {
    recents = upsertRecentWorldbookRecord(recents, `Book_${i}`, 10000 + i * 10000);
  }
  assert.equal(recents.length, 25);
  assert.equal(recents[0].name, 'Book_30');
  assert.equal(recents[24].name, 'Book_6');

  // Re-recording an existing book hoists it to top without duplicates
  recents = upsertRecentWorldbookRecord(recents, 'Book_10', 999999);
  assert.equal(recents.length, 25);
  assert.equal(recents[0].name, 'Book_10');
  assert.equal(recents.filter(r => r.name === 'Book_10').length, 1);

  // Verify worldbook-picker.js preserves existing RECENTS_KEY, lazy pruning, and 5000ms throttle
  assert.match(pickerSrc, /const RECENTS_KEY = 'snapshot\.worldbook-picker\.recents\.v1';/);
  assert.match(pickerSrc, /const RECENT_WRITE_THROTTLE_MS = 5000;/);
  assert.match(pickerSrc, /_lastRecentWrite\.name === cleanName && \(now - _lastRecentWrite\.ts\) < throttleMs/);
  assert.match(pickerSrc, /slice\(0,\s*MAX_RECENT_WORLDBOOKS\)/);
});

test('Task 3 & 4: pinned Flex bottom pagination bars, iOS WKWebView solid surface, and safe chat-preview tag stripping', async () => {
  const { LAYOUT_POLISH_STYLE } = await import('../styles/layout-polish.js');
  const glassSrc = readFileSync(new URL('../glass-selector.js', import.meta.url), 'utf8');
  const chatPreviewSrc = readFileSync(new URL('../chat-preview.js', import.meta.url), 'utf8');
  const timelinesSrc = readFileSync(new URL('../timelines.js', import.meta.url), 'utf8');

  // Flex pinned pagination bars in tabs.js, glass-selector.js, subpages.js
  assert.match(tabsSrc, /function renderPinnedPaginationFooter\(shell, pageMeta\)/);
  assert.match(tabsSrc, /renderPinnedPaginationFooter\(shell, pageMeta\)/);
  assert.match(glassSrc, /id="snap-gs-foot"/);
  assert.match(glassSrc, /listEl\.scrollTop = 0/);
  assert.match(subpagesSrc, /function renderBindSnapshotCharFooter\(shell, state, d\)/);
  assert.match(subpagesSrc, /listEl\.scrollTop = 0/);

  // Standard Flex pinned bottom bar CSS + iOS WKWebView backdrop-filter: none !important + no :has()
  assert.match(LAYOUT_POLISH_STYLE, /\.snap-footer\.is-pagination-bar,[\s\S]*?\.snap-sub-foot\.is-pagination-bar,[\s\S]*?\.snap-selector-foot[\s\S]*?flex-shrink:\s*0;/);
  assert.match(LAYOUT_POLISH_STYLE, /@supports \(-webkit-touch-callout: none\)[\s\S]*?backdrop-filter:\s*none !important;/);
  assert.doesNotMatch(LAYOUT_POLISH_STYLE, /:has\(/);

  // Task 4: chat-preview.js bounded single-line tag regex & timelines.js history cap
  assert.match(chatPreviewSrc, /\[\^<>\\n\]\{0,80\}/);
  assert.match(timelinesSrc, /const MAX_HISTORY_ENTRIES = 20;/);
});

test('Task 1 & Toggle timing: popover-manager whitelists worldbook & preset triggers, panels, backdrops, and search inputs', async () => {
  const { createPopoverManager } = await import('../popover-manager.js');
  const listeners = new Map();
  const root = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    querySelector: () => null,
  };
  const shadow = { querySelectorAll: () => [] };
  let dismissCalls = 0;
  let customOpen = true;
  createPopoverManager({
    root,
    shadow,
    doc: null,
    hasCustomOpen: () => customOpen,
    onDismissCustom: () => { dismissCalls += 1; customOpen = false; return true; },
  });

  const makeNode = (selectorSet) => ({
    matches(sel) {
      return sel.split(',').some(part => selectorSet.has(part.trim()));
    },
  });

  const fire = (type, path, target) => {
    for (const fn of (listeners.get(type) || [])) {
      fn({ target: target || path[0], composedPath: () => path });
    }
  };

  // 1. pointerdown on worldbook dropdown option or trigger must NOT dismiss early (prevents click-through & toggle re-open)
  fire('pointerdown', [makeNode(new Set(['[data-bp-pick]'])), makeNode(new Set(['#snap-wb-picker-dropdown'])), root]);
  fire('pointerdown', [makeNode(new Set(['#snap-book-picker-btn'])), makeNode(new Set(['.snap-wb-picker-anchor'])), root]);
  // 2. pointerdown on preset dropdown option or trigger must NOT dismiss early
  fire('pointerdown', [makeNode(new Set(['[data-pr-pick]'])), makeNode(new Set(['#snap-pr-picker-dropdown'])), root]);
  fire('pointerdown', [makeNode(new Set(['#snap-preset-picker-btn'])), makeNode(new Set(['.snap-wb-picker-anchor'])), root]);
  // 3. focusin on search inputs inside dropdown must NOT dismiss
  const searchInput = makeNode(new Set(['input', '#snap-bp-inline-search']));
  fire('focusin', [searchInput, makeNode(new Set(['#snap-wb-picker-dropdown'])), root], searchInput);
  const prSearchInput = makeNode(new Set(['input', '#snap-pr-inline-search']));
  fire('focusin', [prSearchInput, makeNode(new Set(['#snap-pr-picker-dropdown'])), root], prSearchInput);
  assert.equal(dismissCalls, 0);

  // 4. pointerdown on unrelated element outside dropdown/trigger DOES dismiss
  fire('pointerdown', [makeNode(new Set(['.snap-entry-row'])), root]);
  assert.equal(dismissCalls, 1);
});

test('Task 2 & Audit: inline preset dropdown with 当前使用 badge, iOS WKWebView solid surface, 16px input, and tab/page cleanup', () => {
  // Preset tab uses inline dropdown (modularized in preset-picker.js & re-exported from tabs.js) + 当前使用 badge + scrollTop reset
  const presetPickerSrc = readFileSync(new URL('../preset-picker.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /export \{[\s\S]*?buildInlinePresetPickerListHtml[\s\S]*?\} from '\.\/preset-picker\.js';/);
  assert.match(presetPickerSrc, /export function buildInlinePresetPickerListHtml\(state\)/);
  assert.match(presetPickerSrc, /export function buildInlinePresetPickerHtml\(state\)/);
  assert.match(presetPickerSrc, /export function renderInlinePresetPickerList\(shell, state/);
  assert.match(presetPickerSrc, /class="snap-preset-live-badge">当前使用<\/span>/);
  assert.match(toolbarSrc, /setPresetPickerOpen\(!state\.presetPickerOpen\)/);
  assert.match(toolbarSrc, /t\.closest\('#snap-pr-picker-dropdown'\)/);
  assert.match(toolbarSrc, /if \(shell\.elBody\) shell\.elBody\.scrollTop = 0;/);
  assert.doesNotMatch(toolbarSrc, /t\.closest\('#snap-preset-picker-btn'\)\) \{\s*glassSelector\.open/);

  // Non-destructive search input binding + tab/pagination popover cleanup + mutual exclusion
  assert.match(indexSrc, /el\?\.id === 'snap-pr-inline-search'/);
  assert.match(indexSrc, /function setPresetPickerOpen\(open\)/);
  assert.match(indexSrc, /function beginTabSwitch\(tab\) \{\s*popoverManager\.closeAll\(\);/);
  assert.match(indexSrc, /onPageChange: \(nextPage, key\) => \{\s*popoverManager\.closeAll\(\);/);

  // Stacking context without :has(), pointer-events: auto, 16px input, iOS WKWebView solid surface
  const migSrc = readFileSync(new URL('../styles/migration-polish.js', import.meta.url), 'utf8');
  assert.match(migSrc, /\.snap-toolbar\.is-picker-open\s*\{\s*z-index:\s*var\(--z-popover,\s*60\);/);
  assert.match(migSrc, /\.snap-wb-picker-anchor\.is-picker-open\s*\{\s*z-index:\s*var\(--z-popover,\s*60\);/);
  assert.match(migSrc, /pointer-events:\s*auto;/);
  assert.match(migSrc, /\.snap-wb-picker-dropdown input\[type="text"\]\s*\{\s*font-size:\s*var\(--fs-base,\s*13\.5px\);/);
  const foundationSrc = readFileSync(new URL('../styles/design-foundation.js', import.meta.url), 'utf8');
  assert.match(foundationSrc, /@supports \(-webkit-touch-callout: none\)[\s\S]*?font-size:\s*16px;/);
  assert.doesNotMatch(foundationSrc, /@supports \(-webkit-touch-callout: none\)[^}]*select/);
  assert.match(migSrc, /@supports \(-webkit-touch-callout: none\)[\s\S]*?\.snap-root\.is-solid-texture \.snap-wb-picker-dropdown,[\s\S]*?backdrop-filter:\s*none !important;[\s\S]*?--snap-solid/);
  assert.doesNotMatch(migSrc, /:has\(/);
});
