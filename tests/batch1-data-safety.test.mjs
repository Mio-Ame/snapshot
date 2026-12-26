import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  exportStoreJson,
  inspectImportJson,
  mergeStores,
  parseImportJson,
  sanitizeStore,
} from '../core.js';

const apiSrc = readFileSync(new URL('../api.js', import.meta.url), 'utf8');
const dbSrc = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
const indexSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
const modalSrc = readFileSync(new URL('../local-entry-schemes-modal.js', import.meta.url), 'utf8');
const cropperSrc = readFileSync(new URL('../avatar-cropper.js', import.meta.url), 'utf8');
const subpagesSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');

test('Batch 1.1 & 1.2: IDB cold-start hydration guard and structured { ok, error } write reporting', () => {
  assert.match(dbSrc, /return \{ ok: true, error: null \}/);
  assert.match(dbSrc, /return \{ ok: false, error:/);
  assert.match(apiSrc, /let idbHydrated = false/);
  assert.match(apiSrc, /let preHydrationDirty = false/);
  assert.match(apiSrc, /if \(!idbHydrated\)/);
  assert.match(apiSrc, /export function setPersistErrorHandler/);
  assert.match(apiSrc, /reportIdbWriteResult/);
  assert.match(indexSrc, /setPersistErrorHandler\(/);
  assert.match(indexSrc, /QuotaExceededError/);
});

test('Batch 1.3: Unified history backup inside applySnapshotLive and preset switch-back before prompt restore', () => {
  assert.match(apiSrc, /if \(!opts\.skipHistoryBackup && store\)/);
  assert.match(apiSrc, /async function ensurePresetLoadedForRestore/);
  assert.match(apiSrc, /personaId, globalBooks, themeName/);
  assert.match(apiSrc, /const presetReady = await ensurePresetLoadedForRestore\(st\.presetName\)/);
  assert.match(apiSrc, /已跳过预设开关回溯以防串改/);
});

test('Batch 1.4: inspectImportJson extracts metadata without side effects and mergeStores preserves both sides by ID', () => {
  const existing = sanitizeStore({
    snapshots: [{ id: 's1', name: '旧方案', updatedAt: 100 }, { id: 's2', name: '保留方案', updatedAt: 200 }],
    personaVersions: { 'u1.png': [{ id: 'pv1', name: 'v1', updatedAt: 50 }] },
    charVersions: { 'c1.png': [{ id: 'cv1', name: 'c-v1', updatedAt: 50 }] },
    charTags: ['古风'],
    bindings: { characters: { 'c1.png': 's2' } },
  });
  const incomingRaw = exportStoreJson(sanitizeStore({
    snapshots: [{ id: 's1', name: '新方案', updatedAt: 300 }, { id: 's3', name: '导入方案', updatedAt: 150 }],
    personaVersions: { 'u1.png': [{ id: 'pv2', name: 'v2', updatedAt: 120 }] },
    charVersions: { 'c2.png': [{ id: 'cv2', name: 'c-v2', updatedAt: 120 }] },
    charTags: ['现代'],
    bindings: { characters: { 'c2.png': 's3' } },
  }));

  const inspected = inspectImportJson(incomingRaw);
  assert.equal(inspected.meta.snapshotCount, 2);
  assert.equal(inspected.meta.personaVersionCount, 1);
  assert.equal(inspected.meta.charVersionCount, 1);
  assert.ok(inspected.meta.exportedAt > 0);
  // parseImportJson remains backwards-compatible
  assert.equal(parseImportJson(incomingRaw).snapshots.length, 2);

  const merged = mergeStores(existing, inspected.store);
  assert.equal(merged.snapshots.length, 3);
  assert.equal(merged.snapshots.find(s => s.id === 's1')?.name, '新方案');
  assert.equal(merged.snapshots.find(s => s.id === 's2')?.name, '保留方案');
  assert.equal(merged.snapshots.find(s => s.id === 's3')?.name, '导入方案');
  assert.equal(merged.personaVersions['u1.png'].length, 2);
  assert.equal(merged.charVersions['c1.png'].length, 1);
  assert.equal(merged.charVersions['c2.png'].length, 1);
  assert.deepEqual(merged.charTags.sort(), ['古风', '现代'].sort());
  assert.equal(merged.bindings.characters['c1.png'], 's2');
  assert.equal(merged.bindings.characters['c2.png'], 's3');

  assert.match(subpagesSrc, /export function renderImportBackupPreviewSubpage/);
  assert.match(subpagesSrc, /id="snap-undo-import-btn"/);
  assert.match(subpagesSrc, /data-import-mode="merge"/);
  assert.match(subpagesSrc, /data-import-mode="overwrite"/);
  assert.match(subpageActionsSrc, /importUndoBackup/);
});

test('Batch 1.5: iOS bfcache pagehide guard preserves plugin when ev.persisted is true', () => {
  assert.match(indexSrc, /addEventListener\('pagehide',\s*ev\s*=>\s*\{\s*if \(ev\?\.persisted\) return;\s*activeCleanup\?\.\(\);/);
});

test('Batch 1.6: Rollback on character edit failure, isolated step errors, greeting skip reason, modal/cropper guards', () => {
  assert.match(apiSrc, /const failedSteps = \[\]/);
  assert.match(apiSrc, /当前对话已有后续消息，未切换开场白/);
  assert.match(apiSrc, /部分失败：\$\{failedSteps\.join\('、'\)\}/);
  assert.match(modalSrc, /保存多书组合失败：/);
  assert.match(modalSrc, /应用多书组合失败：/);
  assert.match(modalSrc, /覆盖更新失败：/);
  assert.match(modalSrc, /应用预设条目方案失败：/);
  assert.match(cropperSrc, /裁剪头像失败/);
  assert.match(cropperSrc, /if \(!outCtx\)/);
});
