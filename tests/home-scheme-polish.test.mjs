import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHomeSnapshotManifestItems } from '../core.js';
import { renderPartialPickerHtml } from '../local-entry-scheme-picker.js';

test('default character versions use an explicit badge and custom names retain their identity', () => {
  for (const name of ['', '当前设定', '默认', '默认版本', '原版', ' DEFAULT ', 'Current']) {
    const item=buildHomeSnapshotManifestItems({scope:{charVersion:true},charVersion:{name}}).items[0];
    assert.equal(item.displayText,'角色设定');
    assert.equal(item.title,'角色设定：当前设定');
  }
  const custom=buildHomeSnapshotManifestItems({scope:{charVersion:true},charVersion:{name:'战损版'}}).items[0];
  assert.equal(custom.displayText,'角色 · 战损版');
  assert.equal(custom.title,'角色设定：战损版');
});

test('full and partial editors offer distinct bulk actions without instruction paragraphs', () => {
  const entries=[{id:'a',name:'A',enabled:true}];
  const full=renderPartialPickerHtml({entries,mode:'full'});
  assert.match(full,/snap-ls-full-all-on/);
  assert.match(full,/snap-ls-full-all-off/);
  assert.doesNotMatch(full,/partial-clear|正在编辑|支持柏宝箱|已按柏宝箱/);
  const partial=renderPartialPickerHtml({entries,selectedMap:new Map([['a',false],['b',true]])});
  assert.match(partial,/>清空</);
  assert.match(partial,/snap-ls-selected-on/);
  assert.match(partial,/snap-ls-selected-off/);
  assert.doesNotMatch(partial,/snap-ls-partial-pick-results/);
  assert.doesNotMatch(partial,/snap-ls-full-all-off/);
});
