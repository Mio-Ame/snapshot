import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHomeSnapshotManifestItems } from '../core.js';
test('manifest exposes trimmed module names without image extensions', () => {
 const { items } = buildHomeSnapshotManifestItems({ scope: {theme:true,reasoning:true,background:true},themeName:' 夜色 ',reasoning:{label:' 推理模板 '},background:{title:'湖边.webp'}});
 assert.deepEqual(items.map(({kind,value})=>[kind,value]), [['reasoning','推理模板'],['theme','夜色'],['background','湖边']]);
});
