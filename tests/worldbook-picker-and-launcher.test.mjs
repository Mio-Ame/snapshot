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
  assert.match(tabsSrc, /class="snap-wb-picker-anchor"/);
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
