import { generateAutoSchemeName } from './local-entry-schemes.js'; import { openElementFullscreenEditor } from './fullscreen-text-editor.js';
import { createActionGate } from './action-gate.js';
import {
  applyPersonaMergeToVersions,
  buildPersonaMergePlan,
  buildReleaseVersionToNativePayload,
  computeEffectivePresetEnabledCount,
  computeMergeHitsForKeeper,
  detectProliferatedPersonas,
  duplicateSnapshot,
  buildPresetRenderNodes,
  escapeHtml,
  formatUserError,
  isPersonaPayloadEqualToLive,
  inspectTagHygiene,
  pickBestMergeKeeper,
  resolveMergeGroupForKeeper,
  restorePersonaMergeVersions,
  uid,
} from './core.js';
import { movePersonaToTrash, restorePersonaFromTrash } from './card-actions.js';
import { Host, applyGreetingLoreSchemeLive, autoBackupPersonaBeforeOverwrite, persistStore } from './api.js';
import { preserveScrollPosition } from './scroll-preserve.js';
import { ICONS } from './drawer.js';
import {
  buildPresetInlinePanelHtml,
  buildRegexInlinePanelHtml,
  buildWorldbookInlinePanelHtml,
  isPresetPromptDirty,
  isWorldbookEntryDirty,
  makePresetPromptSnapshot,
  makeWorldbookEntrySnapshot,
  renderFooter,
  renderPresetBody,
  renderPresetTab,
  renderRegexBody,
  renderRegexTab,
  renderSnapshotsBody,
  renderSnapshotsTab,
  renderWorldbookBody,
  renderWorldbookTab,
  visiblePresetGroupNodes,
  presetNodeCollapsed,
  presetFoldKey,
} from './tabs.js';
import { renderUserTab } from './card-tabs.js';
import { recordRecentWorldbook } from './worldbook-picker.js'; import { filterWorldbookEntries, findWorldbookEntryPage } from './worldbook-display.js';
import { getRegexGroupDefinition } from './regex-groups.js';
import { isRegexScriptInGroup } from './regex-group-model.js';
import { computeGreetingLorePatch } from './greeting-lore-scheme.js';
import { copyTextSafe, escAttr } from './drawer-dom.js';
export function bindDrawerBodyEvents(shell, state, {
  editActivePreset,
  ensureBookEntries,
  getCachedBookEntries,
  isActivePresetView,
  locateWorldbookRow,
  openBindSnapshotSubpage,
  openSaveSnapshotSubpage,
  openViewSnapshotSubpage,
  overwriteSnapshotById,
  refreshAll,
  requestApplySnapshot,
  setActiveBook,
  signal,
  syncNativePersonaBar,
}) {
  let wbQuickSwitchSeq = 0;
  const syncPresetEntryDirtyUi = pid => {
    if (!pid) return;
    const esc = escAttr(pid);
    const wrap = shell.elBody.querySelector(`[data-pr-wrap="${esc}"]`);
    if (!wrap) return;
    const nameEl = wrap.querySelector(`[data-pr-name="${esc}"]`);
    const roleEl = wrap.querySelector(`[data-pr-role="${esc}"]`);
    const contentEl = wrap.querySelector(`[data-pr-content="${esc}"]`);
    const livePrompt = (state.livePresetNorm?.prompts || []).find(p => p.id === pid);
    const base = state.presetEntryBaselines.get(pid) || (livePrompt ? makePresetPromptSnapshot(livePrompt) : null);
    if (!base) return;
    const cur = {
      name: nameEl?.value ?? base.name,
      role: roleEl?.value || base.role,
      content: contentEl?.value ?? base.content,
    };
    const dirty = isPresetPromptDirty(cur, base);
    if (dirty) state.presetEntryDrafts.set(pid, cur);
    else state.presetEntryDrafts.delete(pid);
    const countEl = wrap.querySelector(`[data-pr-charcount="${esc}"]`);
    if (countEl) countEl.textContent = `${String(cur.content || '').length} 字`;
    const discardBtn = wrap.querySelector(`[data-pr-discard="${esc}"]`);
    const saveBtn = wrap.querySelector(`[data-pr-save="${esc}"]`);
    if (discardBtn) discardBtn.hidden = !dirty;
    if (saveBtn) saveBtn.hidden = !dirty;
  };
  const syncWorldbookEntryDirtyUi = uidKey => {
    if (!uidKey) return;
    const esc = escAttr(uidKey);
    const panel = shell.elBody.querySelector(`[data-wb-panel="${esc}"]`);
    if (!panel) return;
    const entries = getCachedBookEntries(state.activeBook) || [];
    const entry = entries.find(e => String(e.uid) === String(uidKey));
    const base = state.wbEntryBaselines.get(uidKey) || (entry ? makeWorldbookEntrySnapshot(entry) : null);
    if (!base) return;
    const cur = {
      name: panel.querySelector(`[data-wb-name="${esc}"]`)?.value ?? base.name,
      strategyType: panel.querySelector(`[data-wb-strategy="${esc}"]`)?.value || base.strategyType,
      content: panel.querySelector(`[data-wb-content="${esc}"]`)?.value ?? base.content,
      keys: panel.querySelector(`[data-wb-keys="${esc}"]`)?.value ?? base.keys,
      position: String(panel.querySelector(`[data-wb-pos="${esc}"]`)?.value ?? base.position),
      depth: String(panel.querySelector(`[data-wb-depth="${esc}"]`)?.value ?? base.depth),
    };
    const dirty = isWorldbookEntryDirty(cur, base);
    if (dirty) state.wbEntryDrafts.set(uidKey, cur);
    else state.wbEntryDrafts.delete(uidKey);
    const metaEl = panel.querySelector(`[data-wb-meta="${esc}"]`);
    if (metaEl && entry) {
      const tokens = Math.ceil(String(cur.content || '').replace(/[\x00-\x7f]+/g, t => 'x'.repeat(Math.ceil(t.length / 4))).length);
      metaEl.textContent = `顺序 ${entry.order} · 约 ${tokens} Token`;
    }
    const discardBtn = panel.querySelector(`[data-wb-discard="${esc}"]`);
    const saveBtn = panel.querySelector(`[data-wb-save="${esc}"]`);
    if (discardBtn) discardBtn.hidden = !dirty;
    if (saveBtn) saveBtn.hidden = !dirty;
  };
  shell.elBody.addEventListener('input', ev => {
    const el = ev.target;
    if (!el?.dataset) return;
    const pid = el.dataset.prName ?? el.dataset.prContent ?? el.dataset.prRole;
    if (pid !== undefined) {
      syncPresetEntryDirtyUi(pid);
      return;
    }
    const uidKey = el.dataset.wbName ?? el.dataset.wbContent ?? el.dataset.wbKeys ?? el.dataset.wbDepth;
    if (uidKey !== undefined) {
      syncWorldbookEntryDirtyUi(uidKey);
    }
  }, { signal });
  shell.elBody.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset?.prRole !== undefined) {
      syncPresetEntryDirtyUi(el.dataset.prRole);
      return;
    }
    if (el.dataset?.wbStrategy !== undefined || el.dataset?.wbPos !== undefined || el.dataset?.wbDepth !== undefined) {
      const uidKey = el.dataset.wbStrategy ?? el.dataset.wbPos ?? el.dataset.wbDepth;
      syncWorldbookEntryDirtyUi(uidKey);
      return;
    }
    if (el.dataset.snapCheck) {
      if (el.checked) state.snapSelectedIds.add(el.dataset.snapCheck);
      else state.snapSelectedIds.delete(el.dataset.snapCheck);
      const card = el.closest('.snap-plan-card');
      if (card) card.classList.toggle('is-selected', !!el.checked);
      const selCount = state.snapSelectedIds.size;
      const strip = shell.elBody?.querySelector?.('.snap-batch-strip');
      if (strip) {
        const strong = strip.querySelector('strong');
        if (strong) strong.textContent = String(selCount);
        const delBtn = strip.querySelector('#snap-batch-del-btn');
        if (delBtn) {
          delBtn.disabled = !selCount;
          if (!shell.isConfirmArmed('snap-batch-del')) delBtn.textContent = `删除(${selCount})`;
        }
        const allBtn = strip.querySelector('#snap-batch-all-btn');
        if (allBtn) {
          const allChecks = [...shell.elBody.querySelectorAll('[data-snap-check]')];
          const allSel = allChecks.length > 0 && allChecks.every(c => c.checked);
          allBtn.textContent = allSel ? '取消全选' : '全选';
        }
      } else {
        preserveScrollPosition(el, () => renderSnapshotsBody(shell, state), { root: shell.elContentScroll || shell.elBody });
      }
      return;
    }
    if (el.id === 'snap-merge-keep') {
      const nextKeepId = el.value;
      const synced = resolveMergeGroupForKeeper(state.personas, nextKeepId);
      state.userMerge.keepId = nextKeepId;
      state.userMerge.absorbIds = [];
      state.userMerge.activeGroupKey = synced.activeGroupKey;
      state.userMerge.activeGroupIds = synced.activeGroupIds;
      state.userMerge.activeGroupHits = synced.activeGroupHits;
      preserveScrollPosition(el, () => renderUserTab(shell, state), { root: shell.elBody });
      return;
    }
    if (el.dataset.mergeCand) {
      const aid = el.dataset.mergeCand;
      if (aid === state.userMerge.keepId) return;
      if (el.checked && !state.userMerge.absorbIds.includes(aid)) state.userMerge.absorbIds.push(aid);
      if (!el.checked) state.userMerge.absorbIds = state.userMerge.absorbIds.filter(x => x !== aid);
      const row = el.closest('.snap-merge-cand-row');
      if (row) {
        const keepIdNow = state.userMerge.keepId;
        const inActiveGroup = (state.userMerge.activeGroupIds || []).includes(keepIdNow)
          && (state.userMerge.activeGroupIds || []).includes(aid);
        row.classList.toggle('is-rec-hit', inActiveGroup || !!el.checked);
      }
      const keepId = state.userMerge.keepId;
      const keepObj = state.personas.find(p => p.avatar_id === keepId);
      const prevVersions = keepId ? (state.store.personaVersions[keepId] || []) : [];
      const plan = buildPersonaMergePlan(state.personas, keepId, state.userMerge.absorbIds, prevVersions);
      const planListEl = shell.shadow?.getElementById?.('snap-merge-plan-list') || shell.elBody?.querySelector?.('#snap-merge-plan-list');
      const runBtn = shell.shadow?.getElementById?.('snap-merge-run-btn') || shell.elBody?.querySelector?.('#snap-merge-run-btn');
      if (planListEl && runBtn) {
        planListEl.innerHTML = plan.candidates.length
          ? `<div class="snap-note" style="font-weight:500;color:var(--snap-ink);">将以下 ${plan.candidates.length} 个分身收纳进「${escapeHtml(keepObj?.name || '当前主人设')}」的版本库：</div>`
            + plan.candidates.map(c => `<div class="snap-note">• 「${escapeHtml(c.name)}」→ 内部版本「${escapeHtml(c.versionName)}」</div>`).join('')
          : '<div class="snap-note">请先勾选至少 1 个待合并人设（已锁定到聊天的人设暂不可合并）</div>';
        const mergeArmed = shell.isConfirmArmed('persona-merge-run');
        runBtn.disabled = !plan.candidates.length;
        runBtn.textContent = mergeArmed
          ? `再点确认收纳 ${plan.candidates.length} 个分身`
          : `收纳 ${plan.candidates.length} 个分身`;
      } else {
        preserveScrollPosition(el, () => renderUserTab(shell, state), { root: shell.elBody });
      }
      return;
    }
    if (el.id === 'snap-merge-del-old') {
      state.userMerge.deleteOld = !!el.checked;
    }
  }, { signal });

  async function handleGreetingLoreAction(glApplyBtn) {
    try {
      const primaryBook = state.charWorldbooks?.primary || '';
      const glIdxObj = state.greetingLoreIndex;
      if (!primaryBook || !glIdxObj?.hasAnyScheme) return;
      let targetSwipe = Number(state.greetingLoreSwipeId) || 0;
      if (glApplyBtn.hasAttribute('data-gl-apply')) {
        targetSwipe = Number(glApplyBtn.getAttribute('data-gl-apply')) || 0;
      } else if (glApplyBtn.hasAttribute('data-gl-apply-selected')) {
        const sel = shell.elToolbar?.querySelector?.('[data-gl-select]')
          || shell.elBody?.querySelector?.('[data-gl-select]');
        targetSwipe = sel ? (Number(sel.value) || 0) : targetSwipe;
      }
      const entries = await ensureBookEntries(primaryBook, true);
      const patch = computeGreetingLorePatch(glIdxObj, targetSwipe, entries);
      if (!patch) { shell.toast('该开场白未包含作者世界书标记', 'warning'); return; }
      if (!patch.diffCount) { shell.toast(`已与「${patch.target.label}」配置完全一致`, 'info'); return; }
      const res = await applyGreetingLoreSchemeLive(primaryBook, patch, state.store);
      await ensureBookEntries(primaryBook, true);
      state.greetingLoreDrift = null;
      state.dismissedGreetingLoreKey = '';
      if (state.tab === 'worldbook') renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      else if (state.tab === 'snapshots') renderSnapshotsTab(shell, state);
      shell.toast(`已同步「${patch.target.label}」：开启 ${res.enabledCount} 条 · 关闭 ${res.disabledCount} 条`, 'success');
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast(`同步世界书开关失败：${formatUserError(err, '请稍后重试')}`, 'error');
    }
  }
  const clickGate = createActionGate();
  shell.elBody.addEventListener('click', async ev => {
    try {
      if (!clickGate.acquire(ev)) return;
      const t = ev.target;

      // Worldbook author greeting lore scheme actions (home drift banner & inline controls)
      const glDismissBtn = t.closest('[data-gl-dismiss-drift]');
      if (glDismissBtn) {
        state.dismissedGreetingLoreKey = `${state.charInfo?.id || ''}::${state.greetingLoreSwipeId ?? 0}`;
        renderSnapshotsBody(shell, state);
        return;
      }
      const glApplyBtn = t.closest('[data-gl-apply], [data-gl-apply-selected], [data-gl-restore-drift]');
      if (glApplyBtn) {
        await handleGreetingLoreAction(glApplyBtn);
        return;
      }

      // Mounted worldbook shortcuts scroll with the entry list.
      const wbQuickBtn = t.closest('[data-wb-quick-pick]');
      if (wbQuickBtn) {
        const nextBook = wbQuickBtn.dataset.wbQuickPick || '';
        if (nextBook && nextBook !== state.activeBook) {
          setActiveBook(nextBook);
          state.wbManualSelectedBook = nextBook;
          state.expandedWbUids.clear();
          recordRecentWorldbook(nextBook);
          const seq = ++wbQuickSwitchSeq;
          const entries = await ensureBookEntries(nextBook, false);
          if (seq === wbQuickSwitchSeq && state.activeBook === nextBook && state.tab === 'worldbook' && state.open) {
            renderWorldbookTab(shell, state, entries);
          }
        }
        return;
      }

      // --- Snapshots tab actions ---
      if (t.closest('[data-open-save-snap]')) { openSaveSnapshotSubpage(); return; }
      if (t.closest('#snap-batch-exit-btn')) {
        state.snapBatchMode = false;
        state.snapSelectedIds.clear();
        shell.clearConfirm('snap-batch-del');
        renderSnapshotsBody(shell, state);
        return;
      }
      if (t.closest('#snap-batch-all-btn')) {
        const q = state.snapSearch.toLowerCase();
        const ids = state.store.snapshots.filter(s => (!state.snapGroup || s.group === state.snapGroup) && (!q || `${s.name} ${s.group} ${s.note}`.toLowerCase().includes(q))).map(s => s.id);
        const allSel = ids.length > 0 && ids.every(id => state.snapSelectedIds.has(id));
        state.snapSelectedIds.clear();
        if (!allSel) ids.forEach(id => state.snapSelectedIds.add(id));
        renderSnapshotsBody(shell, state);
        return;
      }
      if (t.closest('#snap-batch-del-btn')) {
        if (!shell.isConfirmArmed('snap-batch-del')) {
          shell.armConfirm('snap-batch-del');
          renderSnapshotsBody(shell, state);
          return;
        }
        shell.clearConfirm('snap-batch-del');
        const delSet = new Set(state.snapSelectedIds);
        state.store.snapshots = state.store.snapshots.filter(s => !delSet.has(s.id));
        Object.keys(state.store.bindings.chats).forEach(k => {
          if (delSet.has(state.store.bindings.chats[k])) {
            delete state.store.bindings.chats[k];
            if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[k];
          }
        });
        Object.keys(state.store.bindings.characters).forEach(k => { if (delSet.has(state.store.bindings.characters[k])) delete state.store.bindings.characters[k]; });
        state.snapSelectedIds.clear();
        state.snapBatchMode = false;
        persistStore(state.store);
        shell.toast(`已删除 ${delSet.size} 份方案`, 'success');
        renderSnapshotsTab(shell, state);
        renderFooter(shell, state);
        return;
      }
      const unbindBtn = t.closest('[data-unbind-src]');
      if (unbindBtn) {
        const src = unbindBtn.dataset.unbindSrc;
        const key = `unbind:${src}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderSnapshotsTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        if (src === 'chat' && state.chatId) delete state.store.bindings.chats[state.chatId];
        if (src === 'character' && state.charInfo.id) delete state.store.bindings.characters[state.charInfo.id];
        persistStore(state.store);
        renderSnapshotsTab(shell, state);
        return;
      }
      const starBtn = t.closest('[data-snap-star]');
      if (starBtn) {
        ev.stopPropagation();
        const snap = state.store.snapshots.find(s => s.id === starBtn.dataset.snapStar);
        if (snap) {
          snap.starred = !snap.starred;
          persistStore(state.store);
          const starredCount = state.store.snapshots.filter(s => s.starred).length;
          const strip = shell.elToolbar?.querySelector?.('.snap-chip-strip');
          if (strip) {
            let chip = strip.querySelector('[data-snap-group="__starred__"]');
            if (starredCount > 0) {
              if (!chip) {
                const allChip = strip.querySelector('[data-snap-group=""]');
                const html = `<button type="button" class="snap-chip snap-star-filter-chip ${state.snapGroup === '__starred__' ? 'active' : ''}" data-snap-group="__starred__">${ICONS.star} 收藏 ${starredCount}</button>`;
                if (allChip) allChip.insertAdjacentHTML('afterend', html);
                else strip.insertAdjacentHTML('afterbegin', html);
              } else {
                chip.innerHTML = `${ICONS.star} 收藏 ${starredCount}`;
              }
            } else if (chip) {
              if (state.snapGroup === '__starred__') {
                state.snapGroup = '';
                strip.querySelector('[data-snap-group=""]')?.classList.add('active');
              }
              chip.remove();
            }
          }
          const pinnedFirst = state.store.settings?.snapshotPinnedFirst !== false;
          if (!pinnedFirst && state.snapGroup !== '__starred__') {
            starBtn.classList.toggle('is-starred', !!snap.starred);
            starBtn.setAttribute('aria-pressed', String(!!snap.starred));
            const lbl = snap.starred ? '取消收藏' : '收藏此方案';
            starBtn.setAttribute('title', lbl);
            starBtn.setAttribute('aria-label', lbl);
            starBtn.innerHTML = snap.starred ? ICONS.starFill : ICONS.star;
          } else {
            preserveScrollPosition(starBtn, () => renderSnapshotsBody(shell, state), { root: shell.elContentScroll || shell.elBody });
          }
        }
        return;
      }
      const applyBtn = t.closest('[data-snap-apply]');
      if (applyBtn) {
        const snap = state.store.snapshots.find(s => s.id === applyBtn.dataset.snapApply);
        if (state.store.settings.snapshotSort === 'lastUsed' && !state.snapFrozenOrderIds) state.snapFrozenOrderIds = [...(state.snapRenderedOrderIds || [])];
        await requestApplySnapshot(snap);
        return;
      }
      const viewBtn = t.closest('[data-snap-view]');
      if (viewBtn) {
        const snap = state.store.snapshots.find(s => s.id === viewBtn.dataset.snapView);
        if (snap) await openViewSnapshotSubpage(snap, viewBtn.dataset.snapSubtab || 'overview', { manifestId: viewBtn.dataset.snapManifest || '' });
        return;
      }
      const dupBtn = t.closest('[data-snap-dup]');
      if (dupBtn) {
        const orig = state.store.snapshots.find(s => s.id === dupBtn.dataset.snapDup);
        if (orig) {
          const copy = duplicateSnapshot(orig, state.store.snapshots.map(s => s.name));
          state.store.snapshots.unshift(copy);
          persistStore(state.store);
          renderSnapshotsTab(shell, state);
          shell.toast(`已复制为新方案「${copy.name}」`, 'success');
          await openViewSnapshotSubpage(copy);
        }
        return;
      }
      const editBtn = t.closest('[data-snap-edit]');
      if (editBtn) {
        const snap = state.store.snapshots.find(s => s.id === editBtn.dataset.snapEdit);
        if (snap) {
          shell.openSubpage({
            type: 'editSnapshotMeta',
            snapshot: snap,
            name: snap.name,
            group: snap.group || '',
            note: snap.note || '',
            scope: { ...snap.scope },
          });
        }
        return;
      }
      const ovBtn = t.closest('[data-snap-overwrite]');
      if (ovBtn) {
        const sid = ovBtn.dataset.snapOverwrite;
        const key = `snap-ov:${sid}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderSnapshotsTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        await overwriteSnapshotById(sid);
        return;
      }
      const bindBtn = t.closest('[data-snap-bind]');
      if (bindBtn) {
        const snap = state.store.snapshots.find(s => s.id === bindBtn.dataset.snapBind);
        if (snap) openBindSnapshotSubpage(snap);
        return;
      }
      const delBtn = t.closest('[data-snap-del]');
      if (delBtn) {
        const sid = delBtn.dataset.snapDel;
        const key = `snap-del:${sid}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderSnapshotsTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        state.store.snapshots = state.store.snapshots.filter(s => s.id !== sid);
        Object.keys(state.store.bindings.chats).forEach(k => {
          if (state.store.bindings.chats[k] === sid) {
            delete state.store.bindings.chats[k];
            if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[k];
          }
        });
        Object.keys(state.store.bindings.characters).forEach(k => {
          if (state.store.bindings.characters[k] === sid) delete state.store.bindings.characters[k];
        });
        persistStore(state.store);
        shell.toast('已删除方案', 'success');
        renderSnapshotsTab(shell, state);
        renderFooter(shell, state);
        return;
      }

      // --- User card inline editor actions ---
      if (t.closest('#snap-p-inline-cancel')) {
        state.userInlineEditor = '';
        renderUserTab(shell, state);
        return;
      }
      if (t.closest('#snap-p-rename-save') && state.currentPersona) {
        const name = shell.shadow.getElementById('snap-p-rename-input')?.value?.trim();
        if (!name) return;
        await Host.renamePersonaInPlace(state.currentPersona.avatar_id, name);
        state.userInlineEditor = '';
        await refreshAll(false);
        shell.toast('已原地改名', 'success');
        return;
      }
      if (t.closest('#snap-p-body-save') && state.currentPersona) {
        const desc = shell.shadow.getElementById('snap-p-body-input')?.value ?? '';
        await Host.updatePersonaInPlace(state.currentPersona.avatar_id, desc, state.currentPersona.lorebook);
        state.userInlineEditor = '';
        await refreshAll(false);
        shell.toast('已保存 User 正文', 'success');
        return;
      }
      if (t.closest('#snap-pv-create-save') && state.currentPersona) {
        const vName = shell.shadow.getElementById('snap-pv-new-name')?.value?.trim() || generateAutoSchemeName((state.store.personaVersions[state.currentPersona.avatar_id] || []).map(v=>v.name),{kind:'version'});
        const dn = shell.shadow.getElementById('snap-pv-new-dn')?.value?.trim() || '';
        const aid = state.currentPersona.avatar_id;
        if (!state.store.personaVersions[aid]) state.store.personaVersions[aid] = [];
        state.store.personaVersions[aid].unshift({
          id: uid('pv'),
          name: vName,
          displayName: dn,
          description: state.currentPersona.description || '',
          lorebook: state.currentPersona.lorebook || '',
          updatedAt: Date.now(),
        });
        persistStore(state.store);
        state.userInlineEditor = '';
        syncNativePersonaBar();
        renderUserTab(shell, state);
        shell.toast(`已存为版本「${vName}」`, 'success');
        return;
      }
      const pvOpen = t.closest('[data-pv-toggle-open]');
      if (pvOpen) {
        const vid = pvOpen.dataset.pvToggleOpen;
        if (state.expandedPvIds.has(vid)) state.expandedPvIds.delete(vid);
        else state.expandedPvIds.add(vid);
        preserveScrollPosition(pvOpen, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      const pvClose = t.closest('[data-pv-close]');
      if (pvClose) {
        state.expandedPvIds.delete(pvClose.dataset.pvClose);
        preserveScrollPosition(pvClose, () => renderUserTab(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      const pvSave = t.closest('[data-pv-save]');
      if (pvSave && state.currentPersona) {
        const vid = pvSave.dataset.pvSave;
        const list = state.store.personaVersions[state.currentPersona.avatar_id] || [];
        const ver = list.find(x => x.id === vid);
        if (!ver) return;
        ver.name = shell.shadow.querySelector(`[data-pv-name="${CSS.escape(vid)}"]`)?.value?.trim() || ver.name;
        ver.displayName = shell.shadow.querySelector(`[data-pv-dn="${CSS.escape(vid)}"]`)?.value?.trim() || '';
        ver.description = shell.shadow.querySelector(`[data-pv-desc="${CSS.escape(vid)}"]`)?.value ?? ver.description;
        ver.updatedAt = Date.now();
        persistStore(state.store);
        syncNativePersonaBar();
        renderUserTab(shell, state);
        shell.toast('已保存内部版本', 'success');
        return;
      }
      const pvApply = t.closest('[data-pv-apply]');
      if (pvApply && state.currentPersona) {
        const vid = pvApply.dataset.pvApply;
        const list = state.store.personaVersions[state.currentPersona.avatar_id] || [];
        const ver = list.find(x => x.id === vid);
        if (!ver) return;
        if (isPersonaPayloadEqualToLive({
          name: ver.displayName || state.currentPersona.name || '',
          description: ver.description || '',
          lorebook: typeof ver.lorebook === 'string' ? ver.lorebook : (state.currentPersona.lorebook || ''),
        }, state.currentPersona)) {
          shell.toast('当前已在使用该人设，无需重复应用', 'info');
          return;
        }
        state.lastPersonaOverwriteUndo = {
          avatarId: state.currentPersona.avatar_id,
          name: state.currentPersona.name || '',
          description: String(state.currentPersona.description || ''),
          lorebook: typeof state.currentPersona.lorebook === 'string' ? state.currentPersona.lorebook : '',
        };
        autoBackupPersonaBeforeOverwrite(state.store, state.currentPersona);
        persistStore(state.store);
        if (ver.displayName && ver.displayName !== state.currentPersona.name) {
          await Host.renamePersonaInPlace(state.currentPersona.avatar_id, ver.displayName);
        }
        await Host.updatePersonaInPlace(state.currentPersona.avatar_id, ver.description, ver.lorebook || undefined);
        await refreshAll(false);
        shell.toast(`已切换至版本「${ver.name}」`, 'success');
        return;
      }
      const pvRelease = t.closest('[data-pv-release]');
      if (pvRelease && state.currentPersona) {
        const vid = pvRelease.dataset.pvRelease;
        const ver = (state.store.personaVersions[state.currentPersona.avatar_id] || []).find(x => x.id === vid);
        if (!ver) return;
        try {
          const payload = buildReleaseVersionToNativePayload(ver, state.personas);
          const avatarBlob = await Host.fetchPersonaAvatarBlob(state.currentPersona.avatar_id);
          await Host.createNativePersona({ ...payload, avatarBlob });
          await refreshAll(false);
          shell.toast(`已放回原生列表：${payload.name}`, 'success');
        } catch (err) {
          shell.toast(`放回失败：${formatUserError(err, '请稍后重试')}`, 'error');
        }
        return;
      }
      const pvDel = t.closest('[data-pv-del]');
      if (pvDel && state.currentPersona) {
        const vid = pvDel.dataset.pvDel;
        const key = `pv-del:${vid}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm(key);
        const aid = state.currentPersona.avatar_id;
        state.store.personaVersions[aid] = (state.store.personaVersions[aid] || []).filter(x => x.id !== vid);
        state.expandedPvIds.delete(vid);
        persistStore(state.store);
        syncNativePersonaBar();
        renderUserTab(shell, state);
        shell.toast('已删除版本', 'success');
        return;
      }
      const mergeGrpBtn = t.closest('[data-merge-group]');
      if (mergeGrpBtn) {
        const idx = Number(mergeGrpBtn.dataset.mergeGroup);
        const grp = detectProliferatedPersonas(state.personas)[idx];
        if (grp?.items?.length >= 2) {
          const curId = state.currentPersona?.avatar_id || '';
          const pMeta = state.store.personaMeta || {};
          const keeper = pickBestMergeKeeper(grp.items, { currentId: curId, personaMeta: pMeta });
          if (!keeper) return;
          state.userMerge.keepId = keeper.avatar_id;
          state.userMerge.activeGroupKey = grp.key || '';
          state.userMerge.activeGroupIds = grp.items.map(x => x.avatar_id);
          state.userMerge.activeGroupHits = computeMergeHitsForKeeper(state.personas, keeper.avatar_id);
          state.userMerge.query = '';
          state.userMerge.absorbIds = grp.items
            .filter(x => x.avatar_id !== keeper.avatar_id && !pMeta[x.avatar_id]?.locked && x.avatar_id !== curId)
            .map(x => x.avatar_id);
          renderUserTab(shell, state);
          const listEl = shell.shadow.getElementById('snap-merge-cand-list');
          if (listEl) listEl.scrollTop = 0;
        }
        return;
      }
      if (t.closest('#snap-clean-orphans-btn')) {
        if (!shell.isConfirmArmed('clean-orphans')) {
          shell.armConfirm('clean-orphans');
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm('clean-orphans');
        let cleaned = 0;
        for (const id of state.userMerge.orphanAvatars || []) {
          try {
            await movePersonaToTrash(state, { avatar_id: id, name: '未命名残留头像' }, { Host, persistStore });
            cleaned++;
          } catch (err) { shell.toast(`部分人设操作失败：${formatUserError(err, '请重试')}`, 'warning'); }
        }
        state.userMerge.orphanAvatars = await Host.listOrphanAvatars();
        await refreshAll(false);
        shell.toast(`已清理 ${cleaned} 个残留头像`, 'success');
        return;
      }
      if (t.closest('#snap-merge-undo-btn') && state.lastPersonaMergeUndo) {
        const undo = state.lastPersonaMergeUndo;
        state.lastPersonaMergeUndo = null;
        state.store.personaVersions[undo.keepId] = restorePersonaMergeVersions(undo);
        persistStore(state.store);
        for (const item of undo.removed || []) {
          const trashEntry = state.store.personaTrash.find(entry => entry.id === item.trashId);
          if (trashEntry) {
            try { await restorePersonaFromTrash(state, trashEntry, { Host, persistStore }); } catch (err) { shell.toast(`部分人设操作失败：${formatUserError(err, '请重试')}`, 'warning'); }
          } else if (item.avatarBlob) {
            try {
              await Host.createNativePersona({
                name: item.name,
                description: item.description,
                lorebook: item.lorebook,
                avatarBlob: item.avatarBlob,
                suggestedAvatarId: item.avatar_id,
              });
            } catch (err) { shell.toast(`部分人设操作失败：${formatUserError(err, '请重试')}`, 'warning'); }
          }
        }
        await refreshAll(false);
        shell.toast('已撤销上次分身整理', 'success');
        return;
      }
      if (t.closest('#snap-merge-run-btn')) {
        if (!shell.isConfirmArmed('persona-merge-run')) {
          shell.armConfirm('persona-merge-run');
          renderUserTab(shell, state);
          return;
        }
        shell.clearConfirm('persona-merge-run');
        const keepId = state.userMerge.keepId;
        const keepObj = state.personas.find(p => p.avatar_id === keepId);
        const prevVersions = keepObj ? structuredClone(state.store.personaVersions[keepId] || []) : [];
        const plan = buildPersonaMergePlan(state.personas, keepId, state.userMerge.absorbIds, prevVersions);
        if (!keepObj || !plan.candidates.length) return;
        const nextVersions = applyPersonaMergeToVersions(prevVersions, plan.candidates, { keepPersona: keepObj });
        state.store.personaVersions[keepId] = nextVersions;
        persistStore(state.store);
        const removed = [];
        if (state.userMerge.deleteOld) {
          for (const c of plan.candidates) {
            try {
              const archived = await movePersonaToTrash(state, c, { Host, persistStore });
              removed.push({ ...c, avatarBlob: archived.avatarBlob, trashId: archived.entry.id });
            } catch (error) {
              shell.toast(`「${c.name}」未移入回收站：${formatUserError(error, '请稍后重试')}`, 'warning');
            }
          }
        }
        state.lastPersonaMergeUndo = { keepId, previousVersions: prevVersions, removed };
        state.userMerge.absorbIds = [];
        state.userMerge.activeGroupKey = '';
        state.userMerge.activeGroupIds = [];
        state.userMerge.activeGroupHits = {};
        await refreshAll(false);
        shell.toast(`已收纳 ${plan.candidates.length} 个分身`, 'success');
        return;
      }

      // --- Worldbook tab actions ---
      if (t.closest('#snap-wb-jump-hygiene')) {
        const entries = getCachedBookEntries(state.activeBook) || [];
        const hygiene = inspectTagHygiene(entries);
        const firstUid = Object.keys(hygiene.byUid).find(k => {
          const h = hygiene.byUid[k];
          return h && (h.unclosed.length || h.duplicateTags.length);
        });
        if (firstUid) {
          state.expandedWbUids.add(firstUid);
          renderWorldbookTab(shell, state, entries);
          locateWorldbookRow(firstUid);
        }
        return;
      }
      const wbOpen = t.closest('[data-wb-open]');
      if (wbOpen) {
        const k = wbOpen.dataset.wbOpen;
        const opening = !state.expandedWbUids.has(k);
        const entries = getCachedBookEntries(state.activeBook) || [];
        const entry = entries.find(e => String(e.uid) === String(k));
        if (opening) {
          state.expandedWbUids.add(k);
          if (entry) state.wbEntryBaselines.set(k, makeWorldbookEntrySnapshot(entry));
          state.wbEntryDrafts.delete(k);
        } else {
          state.expandedWbUids.delete(k);
          state.wbEntryBaselines.delete(k);
          state.wbEntryDrafts.delete(k);
        }
        const wrap = wbOpen.closest('.snap-entry-wrap');
        if (wrap && (!opening || entry)) {
          preserveScrollPosition(wbOpen, () => {
            wrap.classList.toggle('is-expanded', opening);
            wbOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
            const oldPanel = wrap.querySelector('.snap-inline-panel');
            if (oldPanel) oldPanel.remove();
            if (opening && entry) {
              const h = inspectTagHygiene(entries).byUid[String(entry.uid)];
              const warnList = h ? [
                h.unclosed.length ? `未闭合: ${h.unclosed.join(', ')}` : '',
                h.duplicateTags.length ? `重复: ${h.duplicateTags.join(', ')}` : '',
              ].filter(Boolean) : [];
              wrap.insertAdjacentHTML('beforeend', buildWorldbookInlinePanelHtml(entry, warnList, k));
              const ta = wrap.querySelector('.snap-inline-panel textarea');
              if (ta) ta.scrollTop = 0;
            }
          }, { root: shell.shadow, scrollEl: shell.elBody });
        } else {
          preserveScrollPosition(wbOpen, () => renderWorldbookBody(shell, state, entries), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const wbToggle = t.closest('[data-wb-toggle]');
      if (wbToggle && state.activeBook) {
        const k = wbToggle.dataset.wbToggle;
        const on = wbToggle.getAttribute('aria-checked') !== 'true';
        await Host.toggleWorldbookEntry(state.activeBook, k, on);
        await ensureBookEntries(state.activeBook, true);
        const entries = getCachedBookEntries(state.activeBook) || [];
        if (state.wbOnlyOn && !on) {
          preserveScrollPosition(wbToggle, () => renderWorldbookTab(shell, state, entries), { root: shell.shadow || shell.elBody });
        } else {
          wbToggle.setAttribute('aria-checked', on ? 'true' : 'false');
          wbToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
          const onCount = entries.filter(e => e.enabled).length;
          const onlyOnBtn = shell.shadow.getElementById('snap-wb-onlyon-btn');
          if (onlyOnBtn && state.wbOnlyOn) onlyOnBtn.textContent = `已开 ${onCount}`;
        }
        return;
      }
      const wbTall = t.closest('[data-wb-tall]');
      if (wbTall) {
        const ta = shell.shadow.querySelector(`[data-wb-content="${escAttr(wbTall.dataset.wbTall)}"]`);
        if (ta) { const isTall = ta.classList.toggle('is-tall'); wbTall.setAttribute('aria-pressed', isTall ? 'true' : 'false'); wbTall.textContent = isTall ? '还原' : '加高'; }
        return;
      }
      const wbFs = t.closest('[data-wb-fullscreen]');
      if (wbFs) { const ta = shell.shadow.querySelector(`[data-wb-content="${escAttr(wbFs.dataset.wbFullscreen)}"]`); const nm = shell.shadow.querySelector(`[data-wb-name="${escAttr(wbFs.dataset.wbFullscreen)}"]`)?.value || '世界书条目'; openElementFullscreenEditor(shell, ta, { title: `编辑 · ${nm}`, signal }); return; }
      if (t.closest('[data-wb-new-cancel]')) { state.wbNewEntryDraft = null; renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []); return; }
      const jumpToNewWbEntry = async (newUid, msg) => {
        state.expandedWbUids.add(newUid);
        const fresh = await ensureBookEntries(state.activeBook, true);
        state.wbEntryPage = findWorldbookEntryPage(fresh, newUid, { query: state.wbEntrySearch, onlyOn: state.wbOnlyOn, sort: state.store?.settings?.wbSort || 'custom' });
        renderWorldbookTab(shell, state, fresh); locateWorldbookRow(newUid); shell.toast(msg, 'success');
      };
      if (t.closest('[data-wb-new-confirm]') && state.activeBook) {
        const name = (shell.shadow.querySelector('[data-wb-new-name]')?.value || '').trim() || '新条目';
        const strategyType = shell.shadow.querySelector('[data-wb-new-strategy]')?.value || 'constant';
        const content = shell.shadow.querySelector('[data-wb-new-content]')?.value ?? '';
        const newUid = String(await Host.createWorldbookEntry(state.activeBook, { name, content, strategyType }));
        state.wbNewEntryDraft = null; await jumpToNewWbEntry(newUid, `已新建条目「${name}」`); return;
      }
      const wbBatchBtn = t.closest('[data-wb-batch-filtered]');
      if (wbBatchBtn && state.activeBook) {
        const turnOn = wbBatchBtn.dataset.wbBatchFiltered === 'on';
        if (!turnOn && !shell.isConfirmArmed('wb-filtered-off')) { shell.armConfirm('wb-filtered-off'); renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []); return; }
        shell.clearConfirm('wb-filtered-off');
        const matched = filterWorldbookEntries(getCachedBookEntries(state.activeBook) || [], { query: state.wbEntrySearch, onlyOn: state.wbOnlyOn, sort: state.store?.settings?.wbSort || 'custom' });
        const map = {}; matched.forEach(e => { map[String(e.uid)] = turnOn; });
        await Host.batchToggleWorldbookEntries(state.activeBook, map);
        renderWorldbookTab(shell, state, await ensureBookEntries(state.activeBook, true)); shell.toast(`已${turnOn ? '开启' : '关闭'} ${matched.length} 条筛选结果`, 'success'); return;
      }
      const wbCopy = t.closest('[data-wb-copy]');
      if (wbCopy) { await copyTextSafe(shell.shadow.querySelector(`[data-wb-content="${escAttr(wbCopy.dataset.wbCopy)}"]`)?.value ?? '', shell.toast, '已复制条目正文'); return; }
      const wbDup = t.closest('[data-wb-dup]');
      if (wbDup && state.activeBook) {
        const orig = (getCachedBookEntries(state.activeBook) || []).find(e => String(e.uid) === String(wbDup.dataset.wbDup));
        if (!orig) return;
        const copyName = `${orig.name || '未命名'}（副本）`;
        const newUid = String(await Host.createWorldbookEntry(state.activeBook, { name: copyName, content: orig.content || '', strategyType: orig.strategyType || 'constant', keys: orig.keys || orig.key || [], position: orig.position, depth: orig.depth, order: orig.order }));
        await jumpToNewWbEntry(newUid, `已创建副本「${copyName}」`); return;
      }
      const wbDel = t.closest('[data-wb-del]');
      if (wbDel && state.activeBook) {
        const k = wbDel.dataset.wbDel; const cKey = `wb-del:${k}`;
        if (!shell.isConfirmArmed(cKey)) { shell.armConfirm(cKey); wbDel.classList.add('is-armed'); wbDel.innerHTML = `${ICONS.trash} 确认删除`; return; }
        shell.clearConfirm(cKey); await Host.deleteWorldbookEntry(state.activeBook, k);
        state.expandedWbUids.delete(k); state.wbEntryBaselines.delete(k); state.wbEntryDrafts.delete(k);
        renderWorldbookTab(shell, state, await ensureBookEntries(state.activeBook, true)); shell.toast('已删除世界书条目', 'success'); return;
      }
      const wbDiscard = t.closest('[data-wb-discard]');
      if (wbDiscard) {
        const k = wbDiscard.dataset.wbDiscard;
        state.wbEntryDrafts.delete(k);
        preserveScrollPosition(wbDiscard, () => renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []), { root: shell.shadow || shell.elBody });
        return;
      }
      const wbSave = t.closest('[data-wb-save]');
      if (wbSave && state.activeBook) {
        const k = wbSave.dataset.wbSave;
        const name = shell.shadow.querySelector(`[data-wb-name="${escAttr(k)}"]`)?.value ?? '';
        const strategyType = shell.shadow.querySelector(`[data-wb-strategy="${escAttr(k)}"]`)?.value || 'constant';
        const content = shell.shadow.querySelector(`[data-wb-content="${escAttr(k)}"]`)?.value ?? '';
        const rawKeys = shell.shadow.querySelector(`[data-wb-keys="${escAttr(k)}"]`)?.value ?? '';
        const keys = rawKeys.split(',').map(x => x.trim()).filter(Boolean);
        const posVal = Number(shell.shadow.querySelector(`[data-wb-pos="${escAttr(k)}"]`)?.value);
        const depthVal = Number(shell.shadow.querySelector(`[data-wb-depth="${escAttr(k)}"]`)?.value);
        await Host.updateWorldbookEntry(state.activeBook, k, name, content, strategyType, {
          keys,
          position: Number.isInteger(posVal) && posVal >= 0 ? posVal : undefined,
          depth: Number.isInteger(depthVal) && depthVal >= 0 ? depthVal : undefined,
        });
        await ensureBookEntries(state.activeBook, true);
        const freshEntry = (getCachedBookEntries(state.activeBook) || []).find(e => String(e.uid) === String(k));
        if (freshEntry) state.wbEntryBaselines.set(k, makeWorldbookEntrySnapshot(freshEntry));
        else state.wbEntryBaselines.delete(k);
        state.wbEntryDrafts.delete(k);
        preserveScrollPosition(wbSave, () => renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []), { root: shell.shadow || shell.elBody });
        shell.toast('已保存世界书条目', 'success');
        return;
      }

      // --- Preset tab actions ---
      const syncPresetToolbarCountersInPlace = () => {
        const dirtyCount = Math.max(0, Number(state.presetDirtyCount) || 0);
        const saveBtn = shell.shadow.getElementById('snap-pr-save-preset-btn');
        if (saveBtn) {
          saveBtn.hidden = dirtyCount <= 0;
          saveBtn.disabled = dirtyCount <= 0;
          saveBtn.classList.toggle('primary', dirtyCount > 0);
          saveBtn.textContent = dirtyCount > 0 ? `更新预设 · ${dirtyCount}` : '更新预设';
        }
        const onCount = computeEffectivePresetEnabledCount(state.livePresetNorm).effectiveOnCount;
        const onlyOnBtn = shell.shadow.getElementById('snap-pr-onlyon-btn');
        if (onlyOnBtn && state.presetOnlyOn) onlyOnBtn.textContent = `已开 ${onCount}`;
        const foldAllBtn = shell.shadow.getElementById('snap-pr-fold-all-btn');
        if (foldAllBtn) {
          const anyExpanded = visiblePresetGroupNodes(state).some(n => !presetNodeCollapsed(state, n));
          const lbl = foldAllBtn.querySelector('span:last-child');
          if (lbl) lbl.textContent = anyExpanded ? '全部折叠' : '全部展开';
        }
      };
      const syncPresetGroupHeaderInPlace = gid => {
        const escGid = escAttr(gid);
        const groupBox = shell.elBody?.querySelector?.(`.snap-group-box[data-group-id="${escGid}"]`);
        const node = visiblePresetGroupNodes(state).find(n => n.group.id === gid);
        if (!groupBox || !node) return;
        const g = node.group;
        const groupOn = g.managedByMembers ? (node.totalCount > 0 && node.enabledCount === node.totalCount) : !!g.enabled;
        groupBox.classList.toggle('is-disabled', !g.enabled);
        const badge = groupBox.querySelector(`[data-prg-count="${escGid}"]`);
        if (badge) {
          badge.textContent = (!g.managedByMembers && !g.enabled) ? `已停用 · ${node.enabledCount}/${node.totalCount}` : `${node.enabledCount}/${node.totalCount}`;
          badge.classList.toggle('accent', groupOn);
        }
        const sw = groupBox.querySelector(`[data-prg-toggle="${escGid}"]`);
        if (sw) sw.setAttribute('aria-checked', groupOn ? 'true' : 'false');
      };

      const prgFold = t.closest('[data-prg-fold]');
      if (prgFold) {
        const gid = prgFold.dataset.prgFold;
        const key = presetFoldKey(state, gid);
        const node = visiblePresetGroupNodes(state).find(n => n.group.id === gid);
        const curCollapsed = node ? presetNodeCollapsed(state, node) : true;
        const nextCollapsed = !curCollapsed;
        state.presetFoldState[key] = nextCollapsed;
        const groupBox = prgFold.closest('.snap-group-box');
        const itemsEl = groupBox?.querySelector?.('.snap-group-items');
        if (groupBox && (nextCollapsed || (itemsEl && itemsEl.children.length > 0))) {
          groupBox.classList.toggle('is-collapsed', nextCollapsed);
          prgFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
          syncPresetToolbarCountersInPlace();
        } else {
          preserveScrollPosition(prgFold, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const prgToggle = t.closest('[data-prg-toggle]');
      if (prgToggle) {
        const presetName = state.loadedPresetName;
        const gid = prgToggle.dataset.prgToggle;
        const on = prgToggle.getAttribute('aria-checked') !== 'true';
        const managedByMembers = !!state.livePresetNorm.groupsById[gid]?.managedByMembers;
        if (managedByMembers) {
          const members = state.livePresetNorm.prompts.filter(prompt => state.livePresetNorm.promptGroupMap[prompt.id] === gid);
          await editActivePreset(members.map(prompt => prompt.id),
            () => Host.batchTogglePresetStates(Object.fromEntries(members.map(prompt => [prompt.id, on])), {}));
        } else {
          await editActivePreset([gid], () => Host.togglePresetGroup(gid, on), { group: true });
        }
        if (!isActivePresetView(presetName)) return;
        if (state.presetOnlyOn) {
          preserveScrollPosition(prgToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        } else {
          const groupBox = prgToggle.closest('.snap-group-box');
          if (groupBox) {
            syncPresetGroupHeaderInPlace(gid);
            if (managedByMembers) {
              groupBox.querySelectorAll('[data-pr-toggle]').forEach(sw => {
                sw.setAttribute('aria-checked', on ? 'true' : 'false');
                sw.closest('.snap-entry-row')?.classList.toggle('is-on', on);
              });
            }
            syncPresetToolbarCountersInPlace();
          } else {
            preserveScrollPosition(prgToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
          }
        }
        return;
      }
      const prOpen = t.closest('[data-pr-open]');
      if (prOpen) {
        const pid = prOpen.dataset.prOpen;
        const opening = !state.expandedPresetIds.has(pid);
        const prompt = (state.livePresetNorm?.prompts || []).find(p => p.id === pid);
        if (opening) {
          state.expandedPresetIds.add(pid);
          if (prompt) state.presetEntryBaselines.set(pid, makePresetPromptSnapshot(prompt));
          state.presetEntryDrafts.delete(pid);
        } else {
          state.expandedPresetIds.delete(pid);
          state.presetEntryBaselines.delete(pid);
          state.presetEntryDrafts.delete(pid);
        }
        const wrap = prOpen.closest('.snap-entry-wrap');
        if (wrap && (!opening || prompt)) {
          preserveScrollPosition(prOpen, () => {
            wrap.classList.toggle('is-expanded', opening);
            prOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
            const oldPanel = wrap.querySelector('.snap-inline-panel');
            if (oldPanel) oldPanel.remove();
            if (opening && prompt) {
              wrap.insertAdjacentHTML('beforeend', buildPresetInlinePanelHtml(state, prompt));
              const ta = wrap.querySelector(`[data-pr-content="${escAttr(pid)}"]`);
              if (ta) ta.scrollTop = 0;
            }
          }, { root: shell.shadow, scrollEl: shell.elBody });
        } else {
          preserveScrollPosition(prOpen, () => renderPresetBody(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const prBatch = t.closest('[data-pr-batch-filtered]');
      if (prBatch) { await runPresetFilteredBatchToggle(prBatch, shell, state, { buildPresetRenderNodes, editActivePreset, Host, renderPresetBody }); return; }
      const prToggle = t.closest('[data-pr-toggle]');
      if (prToggle) {
        const presetName = state.loadedPresetName;
        const pid = prToggle.dataset.prToggle;
        const nextEnabled = prToggle.getAttribute('aria-checked') !== 'true';
        const parentGid = state.livePresetNorm?.promptGroupMap?.[pid];
        const parentGroup = parentGid ? state.livePresetNorm?.groupsById?.[parentGid] : null;
        const needAutoEnableGroup = !!(nextEnabled && parentGroup && !parentGroup.managedByMembers && parentGroup.enabled === false);
        if (needAutoEnableGroup) {
          await editActivePreset([pid, parentGid], () => Host.batchTogglePresetStates({ [pid]: true }, { [parentGid]: true }));
        } else {
          await editActivePreset([pid], () => Host.togglePresetPrompt(pid, nextEnabled));
        }
        if (!isActivePresetView(presetName)) return;
        const on = state.livePresetNorm.prompts.find(prompt => prompt.id === pid)?.enabled ?? nextEnabled;
        if (state.presetOnlyOn && !on) {
          preserveScrollPosition(prToggle, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        } else {
          prToggle.setAttribute('aria-checked', on ? 'true' : 'false');
          prToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
          const gid = state.livePresetNorm?.promptGroupMap?.[pid];
          if (gid) syncPresetGroupHeaderInPlace(gid);
          syncPresetToolbarCountersInPlace();
        }
        return;
      }
      const prFs = t.closest('[data-pr-fullscreen]');
      if (prFs) { const ta = shell.shadow.querySelector(`[data-pr-content="${escAttr(prFs.dataset.prFullscreen)}"]`); const nm = shell.shadow.querySelector(`[data-pr-name="${escAttr(prFs.dataset.prFullscreen)}"]`)?.value || '预设条目'; openElementFullscreenEditor(shell, ta, { title: `编辑 · ${nm}`, signal }); return; }
      const prCopy = t.closest('[data-pr-copy]');
      if (prCopy) {
        const pid = prCopy.dataset.prCopy;
        const val = shell.shadow.querySelector(`[data-pr-content="${escAttr(pid)}"]`)?.value ?? '';
        await copyTextSafe(val, shell.toast);
        return;
      }

      const prDiscard = t.closest('[data-pr-discard]');
      if (prDiscard) {
        const pid = prDiscard.dataset.prDiscard;
        state.presetEntryDrafts.delete(pid);
        preserveScrollPosition(prDiscard, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        return;
      }
      const prSave = t.closest('[data-pr-save]');
      if (prSave) {
        const tracker = state.presetDirtyTracker;
        const presetName = state.loadedPresetName;
        const pid = prSave.dataset.prSave;
        const submittedDraft = state.presetEntryDrafts.get(pid);
        const editor = prSave.closest('.snap-inline-panel');
        const readEditor = () => ({
          name: editor.querySelector('[data-pr-name]').value,
          content: editor.querySelector('[data-pr-content]').value,
          role: editor.querySelector('[data-pr-role]')?.value,
        });
        const submitted = readEditor();
        const { name, content, role } = submitted;
        const saveRes = await editActivePreset([pid], () => Host.updatePresetPrompt(pid, name, content, role));
        if (tracker === state.presetDirtyTracker && !state.viewPresetName && state.expandedPresetIds.has(pid)) {
          const freshPrompt = state.currentPresetNorm.prompts.find(p => p.id === pid);
          const baseline = makePresetPromptSnapshot(freshPrompt || { name, role, content });
          state.presetEntryBaselines.set(pid, baseline);
          const draft = editor.isConnected ? readEditor() : state.presetEntryDrafts.get(pid);
          if (draft && draft !== submittedDraft
              && isPresetPromptDirty(draft, submitted) && isPresetPromptDirty(draft, baseline)) {
            state.presetEntryDrafts.set(pid, draft);
          } else {
            state.presetEntryDrafts.delete(pid);
          }
        }
        if (isActivePresetView(presetName)) {
          preserveScrollPosition(prSave, () => renderPresetTab(shell, state), { root: shell.shadow || shell.elBody });
        }
        if (saveRes?.persisted === true) {
          shell.toast('已保存到当前预设', 'success');
        } else {
          shell.toast(`已更新当前会话，写入预设文件失败：${formatUserError(saveRes?.error, '请稍后重试')}`, 'warning');
        }
        return;
      }

      // --- Regex tab actions ---
      const syncRegexCountersInPlace = groupBox => {
        const list = state.regexList || [];
        const onCount = list.filter(r => r.enabled).length;
        const totalBadge = shell.shadow.getElementById('snap-rg-total-badge');
        if (totalBadge) totalBadge.textContent = `${onCount}/${list.length}`;
        if (groupBox) {
          const gid = groupBox.dataset.groupId;
          const escGid = escAttr(gid);
          const rows = Array.from(groupBox.querySelectorAll('[data-rg-toggle]'));
          const gOn = rows.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
          const gAllOn = rows.length > 0 && gOn === rows.length;
          const gPartial = !gAllOn && gOn > 0 && gOn < rows.length;
          const badge = groupBox.querySelector(`[data-rg-group-count="${escGid}"]`);
          if (badge) {
            badge.textContent = `${gOn}/${rows.length}`;
            badge.classList.toggle('accent', gAllOn);
            badge.classList.toggle('is-partial', gPartial);
          }
          const gSw = groupBox.querySelector(`[data-rg-group-toggle="${escGid}"]`);
          if (gSw) {
            gSw.setAttribute('aria-checked', gAllOn ? 'true' : (gPartial ? 'mixed' : 'false'));
            gSw.classList.toggle('is-partial', gPartial);
          }
        }
      };
      const rgOpen = t.closest('[data-rg-open]');
      if (rgOpen) {
        const rid = rgOpen.dataset.rgOpen;
        const opening = !state.expandedRegexIds.has(rid);
        if (opening) state.expandedRegexIds.add(rid);
        else state.expandedRegexIds.delete(rid);
        const wrap = rgOpen.closest('.snap-entry-wrap');
        const r = (state.regexList || []).find(x => x.id === rid);
        if (wrap && (!opening || r)) {
          wrap.classList.toggle('is-expanded', opening);
          rgOpen.setAttribute('aria-expanded', opening ? 'true' : 'false');
          const oldPanel = wrap.querySelector('.snap-inline-panel');
          if (oldPanel) oldPanel.remove();
          if (opening && r) {
            wrap.insertAdjacentHTML('beforeend', buildRegexInlinePanelHtml(r));
          }
        } else {
          preserveScrollPosition(rgOpen, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const rgToggle = t.closest('[data-rg-toggle]');
      if (rgToggle) {
        const rid = rgToggle.dataset.rgToggle;
        const on = rgToggle.getAttribute('aria-checked') !== 'true';
        const scope = state.regexScope;
        await Host.toggleRegex(scope, rid, on);
        if (state.regexScope !== scope || state.tab !== 'regex') return;
        const list = await Host.getRegexes(scope);
        if (state.regexScope !== scope || state.tab !== 'regex') return;
        state.regexList = list;
        if (state.regexOnlyOn && !on) {
          preserveScrollPosition(rgToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
        } else {
          rgToggle.setAttribute('aria-checked', on ? 'true' : 'false');
          rgToggle.closest('.snap-entry-row')?.classList.toggle('is-on', on);
          syncRegexCountersInPlace(rgToggle.closest('.snap-group-box'));
        }
        return;
      }
      const rgGroupFold = t.closest('[data-rg-group-fold]');
      if (rgGroupFold) {
        const key = `${state.regexScope}:${rgGroupFold.dataset.rgGroupFold}`;
        const nextCollapsed = rgGroupFold.getAttribute('aria-expanded') === 'true';
        state.regexGroupCollapsed[key] = nextCollapsed;
        const groupBox = rgGroupFold.closest('.snap-group-box');
        const itemsEl = groupBox?.querySelector?.('.snap-group-items');
        if (groupBox && (nextCollapsed || (itemsEl && itemsEl.children.length > 0))) {
          groupBox.classList.toggle('is-collapsed', nextCollapsed);
          rgGroupFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        } else {
          preserveScrollPosition(rgGroupFold, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
        }
        return;
      }
      const rgGroupToggle = t.closest('[data-rg-group-toggle]');
      if (rgGroupToggle) {
        const groupId = rgGroupToggle.dataset.rgGroupToggle;
        const scope = state.regexScope;
        const definition = getRegexGroupDefinition(scope, state.loadedPresetName, state.regexList);
        if (!definition) return;
        const groupScripts = (state.regexList || []).filter(script => isRegexScriptInGroup(script, definition, groupId));
        const enabled = !groupScripts.every(script => script.enabled);
        await Host.batchToggleRegexes(scope, Object.fromEntries(groupScripts.map(script => [script.id, enabled])));
        if (state.regexScope !== scope || state.tab !== 'regex') return;
        const list = await Host.getRegexes(scope);
        if (state.regexScope !== scope || state.tab !== 'regex') return;
        state.regexList = list;
        if (state.regexOnlyOn) {
          preserveScrollPosition(rgGroupToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
        } else {
          const groupBox = rgGroupToggle.closest('.snap-group-box');
          if (groupBox) {
            groupBox.querySelectorAll('[data-rg-toggle]').forEach(sw => {
              sw.setAttribute('aria-checked', enabled ? 'true' : 'false');
              sw.closest('.snap-entry-row')?.classList.toggle('is-on', enabled);
            });
            syncRegexCountersInPlace(groupBox);
          } else {
            preserveScrollPosition(rgGroupToggle, () => renderRegexTab(shell, state), { root: shell.shadow || shell.elBody });
          }
        }
        return;
      }
      const rgCopy = t.closest('[data-rg-copy]');
      if (rgCopy) {
        const r = state.regexList.find(x => x.id === rgCopy.dataset.rgCopy);
        if (r) await copyTextSafe(`${r.find_regex}\n---\n${r.replace_string}`, shell.toast);
        return;
      }
      const rgClose = t.closest('[data-rg-close]');
      if (rgClose) {
        const rid = rgClose.dataset.rgClose;
        state.expandedRegexIds.delete(rid);
        const wrap = rgClose.closest('.snap-entry-wrap');
        if (wrap) {
          wrap.classList.remove('is-expanded');
          wrap.querySelector('[data-rg-open]')?.setAttribute('aria-expanded', 'false');
          wrap.querySelector('.snap-inline-panel')?.remove();
        } else {
          preserveScrollPosition(rgClose, () => renderRegexBody(shell, state), { root: shell.shadow || shell.elBody });
        }
      }
    } catch (err) {
      console.error('[Chrono]', err);
      shell.toast?.(`操作失败：${formatUserError(err, '请稍后重试')}`, 'error');
    } finally { clickGate.release(ev); }
  }, { signal });
}
