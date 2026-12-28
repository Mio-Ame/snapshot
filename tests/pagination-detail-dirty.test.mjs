import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  areNormalizedValuesEqual,
  diffPersonaDraftFields,
  isPersonaPayloadEqualToLive,
  isSnapshotDraftDirty,
  normalizeMultilineText,
} from '../core.js';
import { pushHistoryEntry } from '../timelines.js';
import { createSubpageBackHandler } from '../subpage-back.js';
import { LAYOUT_POLISH_STYLE } from '../styles/layout-polish.js';
import { EDITOR_POLISH_STYLE } from '../styles/editor-polish.js';

test('Task 1: bottom pagination outer bar is transparent with 1px divider, compact height, and >=32px pill buttons', () => {
  assert.match(
    LAYOUT_POLISH_STYLE,
    /\.snap-footer\.is-pagination-bar,[\s\S]*?\.snap-sub-foot\.is-pagination-bar,[\s\S]*?\.snap-selector-foot\s*\{[\s\S]*?flex-shrink:\s*0;[\s\S]*?border-top:\s*1px solid rgba\(0,\s*0,\s*0,\s*0\.06\)\s*!important;[\s\S]*?background:\s*transparent\s*!important;/,
  );
  assert.match(
    LAYOUT_POLISH_STYLE,
    /\.snap-root\.is-dark \.snap-footer\.is-pagination-bar,[\s\S]*?border-top-color:\s*rgba\(255,\s*255,\s*255,\s*0\.08\)\s*!important;[\s\S]*?background:\s*transparent\s*!important;/,
  );
  // iOS WKWebView: outer bar stays transparent while pill gets solid surface without blur
  const iosBlock = LAYOUT_POLISH_STYLE.match(/@supports \(-webkit-touch-callout: none\) \{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(iosBlock, /\.snap-footer\.is-pagination-bar,[\s\S]*?\.snap-selector-foot\s*\{[\s\S]*?background:\s*transparent\s*!important;/);
  assert.match(iosBlock, /\.snap-page-pill\s*\{[\s\S]*?backdrop-filter:\s*none\s*!important;[\s\S]*?background:\s*var\(--snap-l3-glass/);
  // Pill buttons >= 32x32 and tabular-nums
  assert.match(EDITOR_POLISH_STYLE, /\.snap-page-pill\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
  assert.match(EDITOR_POLISH_STYLE, /\.snap-page-pill \.snap-page-btn\.is-round\s*\{[\s\S]*?min-width:\s*32px;[\s\S]*?min-height:\s*32px;/);
});

test('Task 2: scheme detail User editor exposes save-as-new-version, 返回方案 header, 方案 subtitle, and 保存到方案 CTA', () => {
  const subpagesSrc = fs.readFileSync('subpages.js', 'utf8');
  const detailActionsSrc = fs.readFileSync('snapshot-detail-actions.js', 'utf8');
  assert.match(subpagesSrc, /id="snap-vs-persona-save-ver-toggle"/);
  assert.match(subpagesSrc, /id="snap-vs-persona-save-ver-confirm"/);
  assert.match(subpagesSrc, /backTitle:\s*'返回方案'/);
  assert.doesNotMatch(subpagesSrc, /subtitle:\s*`方案 · \$\{snap\.name\}`/);
  assert.match(subpagesSrc, /id="snap-vs-save-btn"[\s\S]*?保存到方案/);
  assert.match(subpagesSrc, /class="snap-vs-manifest-cue"/);
  assert.match(detailActionsSrc, /snap-vs-persona-save-ver-confirm/);
  assert.match(detailActionsSrc, /未修改酒馆当前状态/);
});

test('Task 3: normalized persona dirty check ignores CRLF/null diffs, tracks edits, and resets cleanly on revert', () => {
  assert.equal(normalizeMultilineText('a\r\nb\rc'), 'a\nb\nc');
  assert.equal(normalizeMultilineText(undefined), '');

  const editorDraft = {
    name: '林夏',
    title: '',
    description: '第一行\r\n第二行',
    lorebook: undefined,
    position: 0,
    depth: 2,
    role: 0,
    isDefault: false,
    bindCurrentChar: false,
    bindCurrentChat: false,
    pendingAvatarFile: null,
    baseline: {
      name: '林夏',
      title: null,
      description: '第一行\n第二行',
      lorebook: '',
      position: 0,
      depth: 2,
      role: 0,
      isDefault: false,
      bindCurrentChar: false,
      bindCurrentChat: false,
    },
  };

  // Initial state with \r\n vs \n and undefined vs '' must NOT be dirty
  assert.deepEqual(diffPersonaDraftFields(editorDraft, editorDraft.baseline), []);

  // Edit 1 char -> dirty with exact Chinese field label
  editorDraft.description = '第一行\n第二行!';
  assert.deepEqual(diffPersonaDraftFields(editorDraft, editorDraft.baseline), ['人设正文']);

  // Revert back -> not dirty
  editorDraft.description = '第一行\n第二行';
  assert.deepEqual(diffPersonaDraftFields(editorDraft, editorDraft.baseline), []);

  // Back guard names exact modified fields in toast
  editorDraft.name = '林夏改';
  const toasts = [];
  let armed = false;
  const shell = {
    getSubpage: () => ({ type: 'editPersona', ...editorDraft }),
    isConfirmArmed: () => armed,
    armConfirm: () => { armed = true; },
    clearConfirm: () => { armed = false; },
    closeSubpage: () => null,
    toast: (msg, level) => toasts.push({ msg, level }),
  };
  const back = createSubpageBackHandler(shell, {
    render: () => {},
    isPersonaEditorDirty: d => diffPersonaDraftFields(d, d.baseline).length > 0,
    getPersonaEditorChangedFields: d => diffPersonaDraftFields(d, d.baseline),
  });
  back();
  assert.equal(toasts.length, 1);
  assert.match(toasts[0].msg, /人设名称/);

  // Verify persona-editor-subpage & drawer-body-actions wiring
  const peSrc = fs.readFileSync('persona-editor-subpage.js', 'utf8');
  const bodyActionsSrc = fs.readFileSync('drawer-body-actions.js', 'utf8');
  assert.match(peSrc, /diffPersonaDraftFields\(d,\s*d\.baseline\)/);
  assert.match(peSrc, /export function getPersonaEditorChangedFields/);
  assert.match(bodyActionsSrc, /isPersonaPayloadEqualToLive/);
  assert.match(bodyActionsSrc, /当前已在使用该人设，无需重复应用/);
});

test('Task 3: snapshot draft dirty check, same-persona apply guard, and pushHistoryEntry no-op rejection', () => {
  const baseSnap = {
    id: 's1',
    name: '测试方案',
    updatedAt: 1000,
    persona: { avatarId: 'u1.png', name: '林夏', description: 'A\nB', lorebook: '', versionName: '默认原版' },
  };
  const draftSnap = {
    id: 's1',
    name: '测试方案',
    updatedAt: 9999,
    persona: { avatarId: 'u1.png', name: '林夏', description: 'A\r\nB', lorebook: undefined, versionName: '默认原版' },
  };
  assert.equal(isSnapshotDraftDirty(draftSnap, baseSnap), false);

  draftSnap.persona.description = 'A\nB!';
  assert.equal(isSnapshotDraftDirty(draftSnap, baseSnap), true);
  assert.deepEqual(diffPersonaDraftFields(draftSnap.persona, baseSnap.persona), ['人设正文']);

  draftSnap.persona.description = 'A\nB';
  assert.equal(isSnapshotDraftDirty(draftSnap, baseSnap), false);

  // Live persona equality ignores CRLF
  assert.equal(
    isPersonaPayloadEqualToLive(
      { displayName: '林夏', description: '你好\r\n世界', lorebook: '' },
      { name: '林夏', description: '你好\n世界', lorebook: undefined },
    ),
    true,
  );

  // pushHistoryEntry rejects no-op when afterState equals before state (even with key order / CRLF diffs)
  const before = { kind: 'quick-snapshot', b: 'x\r\ny', a: 1 };
  const after = { a: 1, b: 'x\ny', kind: 'quick-snapshot' };
  assert.equal(areNormalizedValuesEqual(before, after), true);
  const s0 = pushHistoryEntry([], { id: 'h1', label: 'noop', state: before }, { afterState: after });
  assert.equal(s0.length, 0);

  // Consecutive normalized-identical pushes do not grow stack
  const s1 = pushHistoryEntry([], { id: 'h1', label: 'v1', state: before });
  assert.equal(s1.length, 1);
  const s2 = pushHistoryEntry(s1, { id: 'h2', label: 'v2', state: after });
  assert.equal(s2.length, 1);

  // Real state change does push
  const s3 = pushHistoryEntry(s2, { id: 'h3', label: 'v3', state: { ...after, a: 2 } }, { afterState: after });
  assert.equal(s3.length, 2);

  // Verify snapshot-detail-actions short-circuits already-active version clicks and uses syncSnapshotDraftDirty
  const detailActionsSrc = fs.readFileSync('snapshot-detail-actions.js', 'utf8');
  assert.match(detailActionsSrc, /if \(alreadyActive\)\s*\{\s*return;\s*\}/);
  assert.match(detailActionsSrc, /syncSnapshotDraftDirty\(shell,\s*d\)/);
  assert.match(detailActionsSrc, /当前已修改：\$\{changedFields\.join\('、'\)\}/);
});
