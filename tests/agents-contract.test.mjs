import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const canonical = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
const frozen = readFileSync(new URL('../docs/用户需求-冻结-v1.md', import.meta.url), 'utf8');

test('fixed Snapshot UI requirements stay in sync across canonical and frozen contracts', () => {
  for (const requirement of [
    '440px',
    '顶部、底部和贴边侧均留 14px',
    '四角半径 26px',
    'rgba(255,255,255,0.46)',
    'saturate(190%) brightness(1.06)',
    '2 + 3 Bento',
    '只钻入插件内部详情，不改变酒馆原生 Char 或 User',
    '角色世界书独立分组筛选',
    '按角色名显示',
    '按世界书原名显示',
  ]) {
    assert.ok(canonical.includes(requirement), `canonical contract is missing ${requirement}`);
    assert.ok(frozen.includes(requirement), `frozen contract is missing ${requirement}`);
  }
});
