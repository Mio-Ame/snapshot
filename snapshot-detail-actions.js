import { generateAutoSchemeName } from './local-entry-schemes.js';
import {
  buildSnapshotPresetInspectModel,
  diffPersonaDraftFields,
  duplicateSnapshot,
  formatUserError,
  isSnapshotDraftDirty,
  normalizeMultilineText,
  resolveWorldbookScopes,
  resolveSnapshotTargetCharId,
  shouldSwitchSnapshotCharacter,
  toggleDraftDimensionOff,
  uid,
} from './core.js';
import { pickCharVersionFields } from './char-versions.js';
import { planPresetUpgrade } from './version-migration.js';
import { buildCharacterSelectorItems, buildPersonaSelectorItems, buildPresetSelectorItems, buildWorldbookSelectorItems } from './selector-model.js';
import {
  Host,
  buildCombinedCharNameMap,
  captureSingleDimension,
  captureWorldbookEntriesForDraft,
  getCurrentHostTheme,
  getEffectiveThemeAdapter,
  getOrganizerSettings,
  listAvailableBackgrounds,
  listInstalledThemes,
  listSanitizedApiVaultProfiles,
  persistStore,
  startSnapshotGreetingChat,
} from './api.js';
import { preserveScrollPosition } from './scroll-preserve.js';
import { renderSnapshotsTab } from './tabs.js';
import { renderLiveThemeResults } from './subpages.js';
import { openPresetSchemesModal } from './local-entry-schemes-modal.js';
import { buildSnapshotRegexRows, getSnapshotRegexGroups, SNAPSHOT_REGEX_SCOPES } from './snapshot-regex.js';
import {
  buildViewSnapshotPresetInlinePanelHtml,
  buildViewSnapshotWbInlinePanelHtml,
  renderViewSnapshotPresetList,
} from './subpages.js';
import { escAttr } from './drawer-dom.js';

export function markSnapshotDraftDirty(shell, d) {
  d.dirty = true;
  if (d.tokenStats) d.tokenStatsStale = true;
  else d.tokenStats = null;
  const saveBtn = shell.shadow.getElementById('snap-vs-save-btn');
  if (saveBtn) saveBtn.disabled = false;
}

export function syncSnapshotDraftDirty(shell, d) {
  const dirty = isSnapshotDraftDirty(d.draft, d.snapshot);
  d.dirty = dirty;
  if (d.tokenStats) d.tokenStatsStale = true;
  else d.tokenStats = null;
  const saveBtn = shell.shadow?.getElementById?.('snap-vs-save-btn');
  if (saveBtn) saveBtn.disabled = !dirty;
  const head = shell.elSubHead;
  if (head) {
    const existingBadge = head.querySelector('.snap-badge.warn');
    if (dirty && !existingBadge) {
      const closeBtn = head.querySelector('#snap-sub-close-btn');
      if (closeBtn) closeBtn.insertAdjacentHTML('beforebegin', '<span class="snap-badge warn">未保存</span>');
    } else if (!dirty && existingBadge) {
      existingBadge.remove();
    }
  }
  return dirty;
}

export function createSnapshotDetailClickHandler(shell, state, {
  glassSelector,
  loadSnapshotBookDetails,
  openBindSnapshotSubpage,
  openSaveSnapshotSubpage,
  openTempAvatarModal,
  patchSnapshotTokenCardInPlace,
  renderSubpage,
  requestApplySnapshot,
  signal,
}) {
  async function handleSnapshotDetailClick(ev, d) {
    const t = ev.target;
    const newGreeting = t.closest('#snap-vs-greeting-chat');
    if (newGreeting) {
      newGreeting.disabled = true;
      try {
        const ok = await startSnapshotGreetingChat(d.draft);
        shell.toast(ok ? '已用方案开场白新建对话' : '未能选择方案开场白', ok ? 'success' : 'warning');
      } catch (err) {
        shell.toast(`新建对话失败：${formatUserError(err, '请稍后重试')}`, 'error');
      } finally {
        if (newGreeting.isConnected) newGreeting.disabled = false;
      }
      return;
    }
    const vsTab = t.closest('[data-vs-tab]');
    if (vsTab) {
      const nextTab = vsTab.dataset.vsTab;
      const fromManifest = !!vsTab.closest('.snap-vs-manifest-list');
      if (fromManifest && d.subTab === 'overview' && nextTab !== 'overview') {
        d._tabBack = 'overview';
      } else if (nextTab === 'overview') {
        d._tabBack = '';
      } else if (!fromManifest) {
        d._tabBack = '';
      }
      d.subTab = nextTab;
      renderSubpage();
      return;
    }
    if (t.closest('[data-vs-open-avatar-modal]')) {
      openTempAvatarModal({ mode: 'scheme', draftSubpage: d });
      return;
    }
    const openDraftCharPicker = ({ captureCharVersion = false } = {}) => {
      if (!glassSelector) return;
      glassSelector.open({
        title: captureCharVersion ? '选择角色并载入设定' : '关联角色',
        items: buildCharacterSelectorItems(state.characters || [], state.store?.charMeta || {}, {
          activeCharId: state.charInfo?.id || '',
          bindings: state.store?.bindings || {},
        }),
        selectedId: d.draft.charId || '',
        showAvatar: true,
        alwaysSearch: true,
        allowEmpty: !captureCharVersion,
        emptyLabel: '解除角色关联',
        placeholder: '搜索角色名称…',
        onSelect: async item => {
          if (!item) {
            d.draft.charId = '';
            d.draft.charName = '';
            d.draft.charAvatar = '';
            d.dirty = true;
            if (d.tokenStats) d.tokenStatsStale = true;
            preserveScrollPosition(
              shell.shadow?.getElementById?.('snap-vs-charver-editor') || shell.elSubBody,
              () => renderSubpage(),
              { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
            );
            return;
          }
          const ch = (state.characters || []).find(c => c.id === item.id);
          d.draft.charId = item.id;
          d.draft.charName = ch?.name || item.name || item.id;
          d.draft.charAvatar = ch?.avatar || item.id;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          if (captureCharVersion) {
            const details = (await Host.fetchFullCharacterDetails?.(item.id)) || Host.getCharacterDetails?.(item.id);
            if (shell.getSubpage() !== d || d.draft.charId !== item.id) return;
            if (!details) {
              shell.toast('未能读取角色设定', 'warning');
              renderSubpage();
              return;
            }
            d.draft.charVersion = { id: '', name: '默认设定', fields: pickCharVersionFields(details) };
            d.draft.scope.charVersion = true;
            d.editingDim = 'charVersion';
            shell.toast(`已关联「${d.draft.charName}」并载入角色设定，记得点击「保存修改」`, 'info');
          }
          preserveScrollPosition(
            shell.shadow?.getElementById?.('snap-vs-charver-editor') || shell.elSubBody,
            () => renderSubpage(),
            { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
          );
        },
      });
    };

    const openDraftPersonaPicker = () => {
      if (!glassSelector) return;
      const personas = Array.isArray(state.personas) && state.personas.length ? state.personas : (Host.listPersonas?.() || []);
      glassSelector.open({
        title: '选择用户人设',
        items: buildPersonaSelectorItems(personas, state.store?.personaMeta || {}, {
          activeAvatarId: state.currentPersona?.avatar_id || '',
          personaVersions: state.store?.personaVersions || {},
          tags: state.store?.personaTags || [],
        }),
        selectedId: d.draft.persona?.avatarId || '',
        showAvatar: true,
        alwaysSearch: personas.length > 6,
        allowEmpty: false,
        placeholder: '搜索 User 人设名称…',
        onSelect: item => {
          if (!item) return;
          const targetP = personas.find(p => p.avatar_id === item.id);
          if (!targetP) return;
          d.draft.persona = {
            avatarId: targetP.avatar_id,
            name: targetP.name || '',
            description: String(targetP.description || ''),
            lorebook: String(targetP.lorebook || ''),
            position: targetP.position,
            depth: targetP.depth,
            role: targetP.role,
            versionName: '',
          };
          d.draft.scope.persona = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          preserveScrollPosition(
            shell.shadow?.getElementById?.('snap-vs-persona-editor') || shell.elSubBody,
            () => renderSubpage(),
            { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
          );
          shell.toast(`已切换方案 User 为「${d.draft.persona.name}」，记得点击「保存修改」`, 'info');
        },
      });
    };

    const openDraftReasoningPicker = () => {
      if (!glassSelector) return;
      const templates = Host.listReasoningTemplatesWithMeta();
      glassSelector.open({
        title: '选择推理格式模板',
        items: templates.map(template => ({
          id: template.name,
          name: template.name,
          subtitle: template.affixText || '未设置前后缀',
          badges: template.isLive ? [{ label: '当前', tone: 'ok' }] : [],
          initial: 'R',
          searchText: `${template.name} ${template.prefix} ${template.suffix}`.toLowerCase(),
        })),
        selectedId: (typeof d.draft.reasoning === 'string' ? d.draft.reasoning : d.draft.reasoning?.name) || '',
        showAvatar: false,
        alwaysSearch: templates.length > 6,
        allowEmpty: true,
        emptyLabel: '关闭推理 / 不指定模板',
        placeholder: '搜索推理格式模板…',
        onSelect: item => {
          if (!item) {
            toggleDraftDimensionOff(d.draft, 'reasoning');
          } else {
            d.draft.reasoning = item.id;
            d.draft.scope.reasoning = true;
          }
          d.dirty = true;
          preserveScrollPosition(
            shell.elSubBody,
            () => renderSubpage(),
            { scrollEl: shell.elSubBody, root: shell.shadow || shell.elSubBody },
          );
        },
      });
    };

    if (t.closest('#snap-vs-pick-char-inline-btn')) {
      openDraftCharPicker({ captureCharVersion: false });
      return;
    }
    const applyCharVerBtn = t.closest('[data-vs-apply-charver]');
    if (applyCharVerBtn) {
      const vid = applyCharVerBtn.dataset.vsApplyCharver;
      const list = d.draft.charId ? (state.store?.charVersions?.[d.draft.charId] || []) : [];
      const ver = list.find(v => v.id === vid);
      if (ver) {
        const nextCv = { id: ver.id, name: ver.name || '未命名版本', fields: pickCharVersionFields(ver) };
        const curCv = d.draft.charVersion || null;
        if (curCv && curCv.id === nextCv.id
          && normalizeMultilineText(curCv.name) === normalizeMultilineText(nextCv.name)
          && !isSnapshotDraftDirty(curCv.fields || {}, nextCv.fields)) {
          return;
        }
        d.draft.charVersion = nextCv;
        d.draft.scope.charVersion = true;
        syncSnapshotDraftDirty(shell, d);
        renderSubpage();
      }
      return;
    }
    if (t.closest('#snap-vs-pick-persona-btn')) {
      openDraftPersonaPicker();
      return;
    }
    if (t.closest('#snap-vs-persona-save-ver-toggle')) {
      d.savingPersonaVer = !d.savingPersonaVer;
      d.personaVerNameDraft = '';
      renderSubpage();
      if (d.savingPersonaVer) {
        shell.shadow?.getElementById?.('snap-vs-persona-ver-name')?.focus?.();
      }
      return;
    }
    if (t.closest('#snap-vs-persona-save-ver-cancel')) {
      d.savingPersonaVer = false;
      d.personaVerNameDraft = '';
      renderSubpage();
      return;
    }
    if (t.closest('#snap-vs-persona-save-ver-confirm')) {
      const aid = d.draft.persona?.avatarId || state.currentPersona?.avatar_id || '';
      if (!aid) {
        shell.toast('请先通过「更换 User」选择一个 User 再保存版本', 'warning');
        return;
      }
      const existingList = state.store.personaVersions[aid] || [];
      const rawName = String(shell.shadow?.getElementById?.('snap-vs-persona-ver-name')?.value ?? d.personaVerNameDraft ?? '').trim();
      const vName = rawName || generateAutoSchemeName(existingList.map(v => v.name), { kind: 'version' });
      const curName = String(shell.shadow?.getElementById?.('snap-vs-persona-name')?.value ?? d.draft.persona?.name ?? '');
      const curDesc = String(shell.shadow?.getElementById?.('snap-vs-persona-desc')?.value ?? d.draft.persona?.description ?? '');
      const curLore = typeof d.draft.persona?.lorebook === 'string' ? d.draft.persona.lorebook : '';
      const newVer = {
        id: uid('pv'),
        name: vName,
        displayName: curName,
        description: curDesc,
        lorebook: curLore,
        updatedAt: Date.now(),
      };
      if (!state.store.personaVersions[aid]) state.store.personaVersions[aid] = [];
      state.store.personaVersions[aid].unshift(newVer);
      persistStore(state.store);
      d.draft.persona = {
        ...(d.draft.persona || {}),
        avatarId: aid,
        name: curName,
        description: curDesc,
        lorebook: curLore,
        versionName: vName,
      };
      d.draft.scope.persona = true;
      d.savingPersonaVer = false;
      d.personaVerNameDraft = '';
      syncSnapshotDraftDirty(shell, d);
      renderSubpage();
      shell.toast(`已存为新 User 版本「${vName}」并绑定到当前方案（未修改酒馆当前状态）`, 'success');
      return;
    }
    const applyPvBtn = t.closest('[data-vs-apply-pv]');
    if (applyPvBtn) {
      const vid = applyPvBtn.dataset.vsApplyPv;
      const aid = d.draft.persona?.avatarId || '';
      const list = aid ? (state.store?.personaVersions?.[aid] || []) : [];
      const ver = list.find(v => v.id === vid);
      if (ver) {
        const curPv = d.draft.persona || {};
        const nextName = ver.displayName || curPv.name || '';
        const nextDesc = String(ver.description || '');
        const nextLore = typeof ver.lorebook === 'string' ? ver.lorebook : (curPv.lorebook || '');
        const nextVerName = ver.name || '';
        const sameContent = normalizeMultilineText(curPv.name) === normalizeMultilineText(nextName)
          && normalizeMultilineText(curPv.description) === normalizeMultilineText(nextDesc)
          && normalizeMultilineText(curPv.lorebook) === normalizeMultilineText(nextLore);
        const alreadyActive = sameContent && (curPv.versionName === nextVerName || (!curPv.versionName && sameContent));
        if (alreadyActive) {
          return;
        }
        const basePersona = d.snapshot?.persona || {};
        const changedFields = diffPersonaDraftFields(curPv, basePersona);
        const confirmKey = `vs-pv-switch:${vid}`;
        if (changedFields.length > 0 && !shell.isConfirmArmed(confirmKey)) {
          shell.armConfirm(confirmKey, null, 3500);
          shell.toast(`当前已修改：${changedFields.join('、')}，再点一次切换版本将覆盖未保存编辑`, 'warning');
          return;
        }
        shell.clearConfirm(confirmKey);
        d.draft.persona = {
          ...curPv,
          name: nextName,
          description: nextDesc,
          lorebook: nextLore,
          versionName: nextVerName,
        };
        d.draft.scope.persona = true;
        syncSnapshotDraftDirty(shell, d);
        renderSubpage();
      }
      return;
    }
    if (t.closest('[data-vs-pick-reasoning]')) {
      openDraftReasoningPicker();
      return;
    }
    if (t.closest('[data-vs-manage-dims]')) {
      d.managingDims = !d.managingDims;
      renderSubpage();
      return;
    }
    const quickAddBtn = t.closest('[data-vs-dim-quick-add]');
    const dimToggle = t.closest('[data-vs-dim-toggle]');
    if (quickAddBtn || dimToggle) {
      const isQuickAdd = !!quickAddBtn;
      const dim = isQuickAdd ? quickAddBtn.dataset.vsDimQuickAdd : dimToggle.dataset.vsDimToggle;
      const enabled = dim === 'worldbooks' ? resolveWorldbookScopes(d.draft.scope).any : d.draft.scope?.[dim];
      if (!isQuickAdd && enabled) {
        toggleDraftDimensionOff(d.draft, dim);
        if (d.editingDim === dim) d.editingDim = '';
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
        renderSubpage();
        return;
      }
      if (isQuickAdd && dim === 'theme') {
        shell.openSubpage({
          type: 'liveTheme',
          mode: 'pick-theme',
          subSeg: 'theme',
          title: '选择酒馆主题',
          emptyLabel: '不收录主题',
          themes: listInstalledThemes(),
          selectedName: d.draft.theme || '',
          themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
          query: '',
          category: '',
          themePage: 1,
          onSelect: name => {
            if (!name) {
              d.draft.theme = '';
              d.draft.scope.theme = false;
            } else {
              d.draft.theme = name;
              d.draft.scope.theme = true;
            }
            d.dirty = true;
          },
          onSyncBackground: bg => {
            if (!bg) return;
            d.draft.background = bg;
            d.draft.scope.background = true;
            d.dirty = true;
            shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
          },
        });
        renderSubpage();
        return;
      }
      if (isQuickAdd && dim === 'background') {
        const bgPageDesc = {
          type: 'liveTheme',
          mode: 'pick-bg',
          subSeg: 'background',
          title: '选择酒馆背景',
          emptyLabel: '不收录背景',
          backgrounds: null,
          selectedName: d.draft.background?.name || '',
          query: '',
          bgPage: 1,
          onSelect: bg => {
            if (!bg) {
              d.draft.background = null;
              d.draft.scope.background = false;
            } else {
              d.draft.background = bg;
              d.draft.scope.background = true;
            }
            d.dirty = true;
          },
        };
        shell.openSubpage(bgPageDesc);
        renderSubpage();
        const bgs = await listAvailableBackgrounds();
        bgPageDesc.backgrounds = Array.isArray(bgs) ? bgs : [];
        if (shell.getSubpage() === bgPageDesc) renderLiveThemeResults(shell, state, bgPageDesc);
        return;
      }
      if (dim === 'avatars') {
        if (d.snapshot?.avatars && !isQuickAdd) {
          d.draft.avatars = structuredClone(d.snapshot.avatars);
          d.draft.scope.avatars = true;
          d.dirty = true;
          renderSubpage();
        } else {
          openTempAvatarModal({ mode: 'scheme', draftSubpage: d });
        }
        return;
      }
      if (dim === 'reasoning') {
        openDraftReasoningPicker();
        return;
      }
      if (dim === 'charVersion') {
        const draftCharId = d.draft.charId;
        const targetId = draftCharId || state.charInfo?.id || '';
        if (!targetId) {
          openDraftCharPicker({ captureCharVersion: true });
          return;
        }
        const details = (await Host.fetchFullCharacterDetails?.(targetId)) || Host.getCharacterDetails?.(targetId);
        if (shell.getSubpage() !== d || d.draft.charId !== draftCharId) return;
        if (!details) {
          openDraftCharPicker({ captureCharVersion: true });
          return;
        }
        if (!d.draft.charId) {
          d.draft.charId = targetId;
          d.draft.charName = details.name || state.charInfo?.name || targetId;
          d.draft.charAvatar = state.charInfo?.avatar || targetId;
        }
        d.draft.charVersion = { id: '', name: '默认设定', fields: pickCharVersionFields(details) };
        d.draft.scope.charVersion = true;
        d.dirty = true;
        if (d.tokenStats) d.tokenStatsStale = true;
        d.editingDim = 'charVersion';
        renderSubpage();
        shell.toast(`已载入「${d.draft.charName || '当前角色'}」的角色设定，记得点击「保存修改」`, 'info');
        return;
      }
      const res = await captureSingleDimension(dim, state.store);
      if (shell.getSubpage() !== d) return;
      if (!res.ok) {
        if (dim === 'persona') {
          openDraftPersonaPicker();
          return;
        }
        shell.toast(res.reason || '当前酒馆无此项可收录状态', 'warning');
        return;
      }
      d.draft[dim] = res.value;
      Object.assign(d.draft.scope, res.scopePatch);
      d.dirty = true;
      if (d.tokenStats) d.tokenStatsStale = true;
      if (dim === 'worldbooks' && res.value?.entries) {
        await loadSnapshotBookDetails(d, Object.keys(res.value.entries));
        if (shell.getSubpage() !== d) return;
      }
      if (dim === 'regex') {
        try {
          const [gList, cList, pList] = await Promise.all(['global', 'character', 'preset'].map(scope => Host.getRegexes(scope)));
          if (shell.getSubpage() !== d) return;
          const toMap = list => new Map((list || []).map(r => [r.id, String(r.script_name || r.name || '').trim()]));
          d.liveRegexNames = { global: toMap(gList), character: toMap(cList), preset: toMap(pList) };
        } catch (_) {}
      }
      if (isQuickAdd && ['worldbooks', 'preset', 'regex', 'helperScripts', 'api'].includes(dim)) {
        d.subTab = dim === 'helperScripts' ? 'scripts' : dim;
      }
      preserveScrollPosition(quickAddBtn || dimToggle || shell.elSubBody, renderSubpage, { root: shell.elSubBody, scrollEl: shell.elSubBody });
      shell.toast('已抓取当前酒馆状态并加入方案，记得点击「保存修改」', 'info');
      return;
    }
    const advFoldBtn = t.closest('[data-vs-adv-fold]');
    if (advFoldBtn) {
      d.advOpen = !d.advOpen;
      const box = advFoldBtn.closest('.snap-group-box');
      if (box) {
        box.classList.toggle('is-collapsed', !d.advOpen);
        advFoldBtn.setAttribute('aria-expanded', d.advOpen ? 'true' : 'false');
      } else {
        preserveScrollPosition(advFoldBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      }
      return;
    }
    if (t.closest('#snap-vs-wb-add-btn')) {
      const org = getOrganizerSettings();
      const charNameMap = buildCombinedCharNameMap(org);
      const existingSet = new Set(Object.keys(d.draft.worldbooks?.entries || {}));
      const available = state.worldbooks.filter(bk => !existingSet.has(bk));
      const mountedSet = new Set([
        ...(state.globalWorldbooks || []),
        state.charWorldbooks?.primary,
        ...(state.charWorldbooks?.additional || []),
        state.chatWorldbook,
        state.currentPersona?.lorebook,
      ].filter(Boolean));
      glassSelector.open({
        title: '添加世界书到方案',
        items: buildWorldbookSelectorItems(available, {
          charNameMap,
          mountedSet,
          globalSet: new Set(state.globalWorldbooks || []),
          pinnedSet: new Set(state.store.settings.pinnedWorldbooks || []),
          organizerSettings: org,
        }),
        tags: ['已挂载', '角色世界书', '全局', '收藏'],
        showAvatar: false,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: '搜索世界书或角色名…',
        onSelect: async item => {
          if (!item?.id) return;
          const captured = await captureWorldbookEntriesForDraft(item.id, !!d.draft.scope.worldbookStrategies);
          if (!captured) {
            shell.toast(`暂时无法读取世界书「${item.id}」`, 'warning');
            return;
          }
          if (!d.draft.worldbooks) d.draft.worldbooks = { global: [], char: null, chat: null, entries: {}, deletedBooks: [] };
          if (!d.draft.worldbooks.entries) d.draft.worldbooks.entries = {};
          d.draft.worldbooks.entries[item.id] = captured.toggles;
          if (captured.names) {
            d.draft.worldbooks.entryNames = d.draft.worldbooks.entryNames || {};
            d.draft.worldbooks.entryNames[item.id] = captured.names;
          }
          if (captured.strategies) {
            d.draft.worldbooks.strategies = d.draft.worldbooks.strategies || {};
            d.draft.worldbooks.strategies[item.id] = captured.strategies;
          }
          d.wbDetails[item.id] = captured.details;
          d.foldMap[`wb::${item.id}`] = false;
          d.dirty = true;
          renderSubpage();
        },
      });
      return;
    }
    const wbRemove = t.closest('[data-vs-wb-remove]');
    if (wbRemove && d.draft.worldbooks?.entries) {
      const bk = wbRemove.dataset.vsWbRemove;
      const key = `remove-scheme-worldbook:${d.snapshot.id}:${bk}`;
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        shell.toast(`再点一次将「${bk}」从方案移除`, 'warning');
        return;
      }
      shell.clearConfirm(key);
      delete d.draft.worldbooks.entries[bk];
      if (d.draft.worldbooks.entryNames) delete d.draft.worldbooks.entryNames[bk];
      if (d.draft.worldbooks.strategies) delete d.draft.worldbooks.strategies[bk];
      d.dirty = true;
      preserveScrollPosition(wbRemove, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      return;
    }
    const wbBookToggle = t.closest('[data-vs-wb-book-toggle]');
    if (wbBookToggle && d.draft.worldbooks?.entries) {
      const bk = wbBookToggle.dataset.vsWbBookToggle;
      const map = d.draft.worldbooks.entries[bk] || {};
      const keys = Object.keys(map);
      const nextVal = !(keys.length > 0 && keys.every(k => map[k]));
      keys.forEach(k => { map[k] = nextVal; });
      d.draft.worldbooks.entries[bk] = map;
      markSnapshotDraftDirty(shell, d);
      const box = wbBookToggle.closest('.snap-group-box');
      if (box) {
        wbBookToggle.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        const cnt = box.querySelector('[data-vs-wb-count]');
        if (cnt) cnt.textContent = `${nextVal ? keys.length : 0}/${keys.length}`;
        box.querySelectorAll('[data-vs-wb-toggle]').forEach(sw => {
          sw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
          sw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
        });
      } else {
        preserveScrollPosition(wbBookToggle, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      }
      return;
    }
    const wbEntryExp = t.closest('[data-vs-wb-entry-expand]');
    if (wbEntryExp) {
      const expKey = wbEntryExp.dataset.vsWbEntryExpand;
      if (!(d.expandedWbEntries instanceof Set)) d.expandedWbEntries = new Set();
      const opening = !d.expandedWbEntries.has(expKey);
      if (opening) d.expandedWbEntries.add(expKey);
      else d.expandedWbEntries.delete(expKey);
      const wrap = wbEntryExp.closest('.snap-entry-wrap');
      const parts = String(expKey || '').split('::');
      const bk = parts[1] || '';
      const uidKey = parts.slice(2).join('::');
      const entry = (d.wbDetails?.[bk] || []).find(item => String(item.uid) === uidKey);
      if (wrap && (!opening || entry)) {
        preserveScrollPosition(wbEntryExp, () => {
          wrap.classList.toggle('is-expanded', opening);
          wbEntryExp.setAttribute('aria-expanded', opening ? 'true' : 'false');
          wrap.querySelector('.snap-inline-panel')?.remove();
          if (opening && entry) {
            wrap.insertAdjacentHTML('beforeend', buildViewSnapshotWbInlinePanelHtml(entry));
          }
        }, { root: shell.shadow, scrollEl: shell.elSubBody });
      } else {
        preserveScrollPosition(wbEntryExp, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      }
      return;
    }
    const prExpand = t.closest('[data-vs-pr-expand]');
    if (prExpand) {
      const pid = prExpand.dataset.vsPrExpand;
      if (!(d.expandedPrIds instanceof Set)) d.expandedPrIds = new Set();
      const opening = !d.expandedPrIds.has(pid);
      if (opening) d.expandedPrIds.add(pid);
      else d.expandedPrIds.delete(pid);
      const wrap = prExpand.closest('.snap-entry-wrap');
      if (wrap) {
        let item = null;
        if (opening) {
          const snap = d.draft || d.snapshot;
          const liveNorm = snap?.preset?.name === state.loadedPresetName ? state.livePresetNorm : null;
          const norm = liveNorm || Host.getPresetByNameNormalized(snap?.preset?.name || '', { disk: true });
          const model = buildSnapshotPresetInspectModel(snap.preset, norm, { search: '', onlyOn: false });
          for (const node of (model.nodes || [])) {
            if (node.type === 'group') {
              const hit = (node.items || []).find(x => x.id === pid);
              if (hit) { item = hit; break; }
            } else if (node.prompt?.id === pid) {
              item = node.prompt; break;
            }
          }
        }
        if (!opening || item) {
          preserveScrollPosition(prExpand, () => {
            wrap.classList.toggle('is-expanded', opening);
            prExpand.setAttribute('aria-expanded', opening ? 'true' : 'false');
            wrap.querySelector('.snap-inline-panel')?.remove();
            if (opening && item) {
              wrap.insertAdjacentHTML('beforeend', buildViewSnapshotPresetInlinePanelHtml(item));
            }
          }, { root: shell.shadow, scrollEl: shell.elSubBody });
          return;
        }
      }
      preserveScrollPosition(prExpand, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
      return;
    }
    if (t.closest('#snap-vs-api-profile-btn') && d.draft.api) {
      const profiles = Host.listConnectionProfiles();
      const vaultProfiles = listSanitizedApiVaultProfiles(state.store?.settings?.ecosystem);
      const items = [
        ...profiles.map(p => ({
          id: `native:${p.id}`,
          rawId: p.id,
          kind: 'native',
          name: p.name,
          subtitle: [p.api, p.model].filter(Boolean).join(' · '),
          tags: p.api ? [p.api] : [],
          filterTags: p.api ? [p.api] : [],
          badges: (!d.draft.api.vaultProfileId && p.id === d.draft.api.profileId) ? [{ label: '当前', tone: 'ok' }] : [],
          initial: 'A',
          searchText: `${p.name} ${p.api || ''} ${p.model || ''}`.toLowerCase(),
        })),
        ...vaultProfiles.map(vp => ({
          id: `vault:${vp.id}`,
          rawId: vp.id,
          kind: 'vault',
          name: vp.name,
          subtitle: [vp.source, vp.model].filter(Boolean).join(' · ') || '小钥匙配置（只读脱敏引用）',
          tags: vp.source ? [vp.source] : [],
          filterTags: ['小钥匙', ...(vp.source ? [vp.source] : [])],
          badges: [
            { label: '小钥匙', tone: 'accent' },
            ...(d.draft.api.vaultProfileId === vp.id ? [{ label: '当前', tone: 'ok' }] : []),
          ],
          initial: 'K',
          searchText: `${vp.name} ${vp.source || ''} ${vp.model || ''} 小钥匙`.toLowerCase(),
        })),
      ];
      glassSelector.open({
        title: '选择 API 连接配置',
        items,
        selectedId: d.draft.api.vaultProfileId
          ? `vault:${d.draft.api.vaultProfileId}`
          : (d.draft.api.profileId ? `native:${d.draft.api.profileId}` : ''),
        showAvatar: false,
        alwaysSearch: items.length > 6,
        allowEmpty: true,
        emptyLabel: '自定义配置',
        placeholder: '搜索连接配置名或模型…',
        onSelect: item => {
          if (!item) {
            d.draft.api.profileId = '';
            d.draft.api.profileName = '';
            d.draft.api.vaultProfileId = '';
            d.draft.api.vaultProfileName = '';
          } else if (item.kind === 'vault') {
            const found = vaultProfiles.find(vp => vp.id === item.rawId);
            d.draft.api.profileId = '';
            d.draft.api.profileName = '';
            d.draft.api.vaultProfileId = item.rawId;
            d.draft.api.vaultProfileName = item.name;
            if (found?.source) d.draft.api.source = found.source;
            if (found?.model) d.draft.api.model = found.model;
          } else {
            const found = profiles.find(p => p.id === item.rawId);
            d.draft.api.vaultProfileId = '';
            d.draft.api.vaultProfileName = '';
            d.draft.api.profileId = item.rawId;
            d.draft.api.profileName = item.name;
            if (found?.api) d.draft.api.source = found.api;
            if (found?.model) d.draft.api.model = found.model;
          }
          d.dirty = true;
          renderSubpage();
        },
      });
      return;
    }
    const apiUrlToggleBtn = t.closest('#snap-vs-api-url-toggle');
    if (apiUrlToggleBtn) {
      d.revealApiUrl = !d.revealApiUrl;
      preserveScrollPosition(apiUrlToggleBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      return;
    }
    if (t.closest('[data-vs-token-wb-toggle]')) {
      d.tokenWbExpanded = !d.tokenWbExpanded;
      patchSnapshotTokenCardInPlace(d);
      return;
    }
    if (t.closest('#snap-vs-open-audit')) {
      shell.openSubpage({
        type: 'missingAudit',
        snapshot: d.draft,
        switchChar: d.switchChar ?? null,
        switchCharId: d.switchCharId || '',
      });
      return;
    }
    if (t.closest('#snap-vs-edit-meta')) {
      shell.openSubpage({
        type: 'editSnapshotMeta',
        snapshot: d.snapshot,
        name: d.draft.name,
        group: d.draft.group || '',
        note: d.draft.note || '',
        scope: { ...d.draft.scope },
      });
      return;
    }
    if (t.closest('#snap-vs-bind-btn')) {
      openBindSnapshotSubpage(d.snapshot);
      return;
    }
    const syncVsPresetCountersInPlace = groupBox => {
      const preset = d.draft.preset;
      const norm = Host.getPresetByNameNormalized(preset.name) || state.livePresetNorm;
      const model = buildSnapshotPresetInspectModel(preset, norm, { search: d.query || '' });
      const groupId = groupBox?.querySelector('[data-vs-prg-toggle]')?.dataset.vsPrgToggle;
      const group = model.nodes.find(node => node.type === 'group' && node.group.id === groupId);
      if (group) {
        groupBox.classList.toggle('is-disabled', !group.group.enabled);
        const count = groupBox.querySelector('[data-vs-prg-count]');
        if (count) {
          count.textContent = `${group.effectiveOnCount}/${group.totalCount}`;
          count.classList.toggle('accent', group.group.enabled);
        }
      }
      const totalEl = shell.shadow.getElementById('snap-vs-pr-total-badge');
      if (totalEl) totalEl.textContent = `${model.effectiveOnTotal}/${model.totalPrompts}`;
    };
    if (t.closest('#snap-vs-wb-fold-all') && d.draft.worldbooks?.entries) {
      const books = Object.keys(d.draft.worldbooks.entries || {});
      const anyExpanded = books.some(bk => d.foldMap[`wb::${bk}`] === false);
      const nextCollapsed = anyExpanded;
      books.forEach(bk => { d.foldMap[`wb::${bk}`] = nextCollapsed; });
      preserveScrollPosition(t, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      return;
    }
    if (t.closest('#snap-vs-pr-only-on') && d.draft.preset) {
      d.presetOnlyOn = !d.presetOnlyOn;
      const btn = shell.shadow.getElementById('snap-vs-pr-only-on');
      if (btn) {
        btn.classList.toggle('active', !!d.presetOnlyOn);
        btn.setAttribute('aria-pressed', String(!!d.presetOnlyOn));
      }
      preserveScrollPosition(t, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
      return;
    }
    if (t.closest('#snap-vs-pr-fold-all') && d.draft.preset) {
      const norm = Host.getPresetByNameNormalized(d.draft.preset.name) || state.livePresetNorm;
      const model = buildSnapshotPresetInspectModel(d.draft.preset, norm, { search: d.query || '', onlyOn: !!d.presetOnlyOn });
      const groupIds = model.nodes.filter(n => n.type === 'group').map(n => n.group.id);
      const anyExpanded = groupIds.some(gid => d.foldMap[`pr::${gid}`] === false);
      const nextCollapsed = anyExpanded;
      groupIds.forEach(gid => { d.foldMap[`pr::${gid}`] = nextCollapsed; });
      const foldBtn = shell.shadow.getElementById('snap-vs-pr-fold-all');
      if (foldBtn) foldBtn.textContent = nextCollapsed ? '全部展开' : '全部折叠';
      preserveScrollPosition(t, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
      return;
    }
    if (t.closest('#snap-vs-rg-fold-all') && d.draft.regex) {
      const activeSc = d.regexScope || 'global';
      const rows = buildSnapshotRegexRows(d.draft, activeSc, d.liveRegexNames?.[activeSc]);
      const groups = getSnapshotRegexGroups(d.draft, activeSc, state.loadedPresetName, rows) || [];
      if (groups.length) {
        d.regexGroupCollapsed ||= {};
        const anyExpanded = groups.some(g => {
          const ck = `${activeSc}:${g.id}`;
          const isCol = Object.prototype.hasOwnProperty.call(d.regexGroupCollapsed, ck)
            ? !!d.regexGroupCollapsed[ck]
            : !!g.collapsed;
          return !isCol;
        });
        const nextCollapsed = anyExpanded;
        groups.forEach(g => { d.regexGroupCollapsed[`${activeSc}:${g.id}`] = nextCollapsed; });
        preserveScrollPosition(t, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      }
      return;
    }
    const wbFold = t.closest('[data-vs-wb-fold]');
    if (wbFold) {
      const key = `wb::${wbFold.dataset.vsWbFold}`;
      const nextCollapsed = d.foldMap[key] === false;
      d.foldMap[key] = nextCollapsed;
      preserveScrollPosition(wbFold, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      return;
    }
    const wbSw = t.closest('[data-vs-wb-toggle]');
    if (wbSw && d.draft.worldbooks?.entries) {
      const [bk, uidKey] = wbSw.dataset.vsWbToggle.split('::');
      if (!d.draft.worldbooks.entries[bk]) d.draft.worldbooks.entries[bk] = {};
      const nextVal = wbSw.getAttribute('aria-checked') !== 'true';
      d.draft.worldbooks.entries[bk][uidKey] = nextVal;
      markSnapshotDraftDirty(shell, d);
      wbSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      wbSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
      const box = wbSw.closest('.snap-group-box');
      if (box) {
        const map = d.draft.worldbooks.entries[bk] || {};
        const keys = Object.keys(map);
        const onCnt = keys.filter(k => map[k]).length;
        const cnt = box.querySelector('[data-vs-wb-count]');
        if (cnt) cnt.textContent = `${onCnt}/${keys.length}`;
        const bkSw = box.querySelector('[data-vs-wb-book-toggle]');
        if (bkSw) bkSw.setAttribute('aria-checked', (keys.length > 0 && onCnt === keys.length) ? 'true' : 'false');
      }
      return;
    }
    const prgFold = t.closest('[data-vs-prg-fold]');
    if (prgFold) {
      const key = `pr::${prgFold.dataset.vsPrgFold}`;
      const nextCollapsed = d.foldMap[key] === false;
      d.foldMap[key] = nextCollapsed;
      preserveScrollPosition(prgFold, () => renderViewSnapshotPresetList(shell, state, d), { root: shell.shadow || shell.elSubBody });
      return;
    }
    const prgSw = t.closest('[data-vs-prg-toggle]');
    if (prgSw && d.draft.preset) {
      const nextVal = prgSw.getAttribute('aria-checked') !== 'true';
      d.draft.preset.groups[prgSw.dataset.vsPrgToggle] = nextVal;
      markSnapshotDraftDirty(shell, d);
      prgSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      syncVsPresetCountersInPlace(prgSw.closest('.snap-group-box'));
      return;
    }
    const prSw = t.closest('[data-vs-pr-toggle]');
    if (prSw && d.draft.preset) {
      const nextVal = prSw.getAttribute('aria-checked') !== 'true';
      d.draft.preset.prompts[prSw.dataset.vsPrToggle] = nextVal;
      markSnapshotDraftDirty(shell, d);
      prSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      prSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
      syncVsPresetCountersInPlace(prSw.closest('.snap-group-box'));
      return;
    }
    const rgScopeBtn = t.closest('[data-vs-rg-scope]');
    if (rgScopeBtn) {
      const scope = rgScopeBtn.dataset.vsRgScope;
      if (SNAPSHOT_REGEX_SCOPES.includes(scope) && scope !== d.regexScope) {
        d.regexScope = scope;
        renderSubpage();
      }
      return;
    }
    if (t.closest('#snap-vs-rg-pick-char-btn') && glassSelector) {
      const chars = Host.listAllCharacters();
      glassSelector.open({
        title: '选择角色正则来源',
        items: buildCharacterSelectorItems(chars, state.store.charMeta),
        selectedId: d.draft.regex?.characterSource?.id || d.draft.charId || '',
        showAvatar: true,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: '搜索角色名…',
        onSelect: async item => {
          if (!item?.id || shell.getSubpage() !== d) return;
          const regex = d.draft.regex;
          const request = Symbol();
          d.regexSourceRequest = request;
          let catalog = Host.getCharacterRegexCatalog(item.id);
          if (!catalog) {
            const raw = await Host.fetchRawCharacterCard(item.id);
            catalog = raw?.regex_scripts?.filter(script => script?.id).map(script => ({
              id: String(script.id), name: String(script.scriptName || script.script_name || ''), enabled: !script.disabled,
            }));
          }
          if (shell.getSubpage() !== d || d.regexSourceRequest !== request || d.draft.regex !== regex) return;
          if (!catalog) {
            shell.toast('未能读取所选角色的正则', 'warning');
            return;
          }
          const previous = regex?.character || {};
          const character = Object.fromEntries(catalog.map(({ id, enabled }) => [
            id, Object.hasOwn(previous, id) ? !!previous[id] : !!enabled,
          ]));
          const names = new Map(catalog.map(({ id, name }) => [id, name]));
          d.draft.regex = {
            ...regex,
            character,
            characterSource: { id: item.id, name: item.name || item.id },
            names: { ...regex?.names, character: Object.fromEntries(names) },
          };
          d.liveRegexNames = { ...d.liveRegexNames, character: names };
          d.regexSourceLoaded = true;
          d.regexScope = 'character';
          d.draft.scope.regex = true;
          markSnapshotDraftDirty(shell, d);
          renderSubpage();
          shell.toast(`已载入「${item.name || item.id}」的 ${catalog.length} 条角色正则`, catalog.length ? 'success' : 'info');
        },
      });
      return;
    }
    const regexScope = d.regexScope;
    const regexMap = SNAPSHOT_REGEX_SCOPES.includes(regexScope) && d.draft.regex?.[regexScope];
    const rgGroupFold = t.closest('[data-vs-rg-group-fold]');
    const regexGroup = t.closest('[data-vs-rg-group]');
    if (rgGroupFold && regexGroup && regexMap) {
      d.regexGroupCollapsed ||= {};
      d.regexGroupCollapsed[`${regexScope}:${regexGroup.dataset.vsRgGroup}`] = rgGroupFold.getAttribute('aria-expanded') === 'true';
      preserveScrollPosition(rgGroupFold, renderSubpage, { scrollEl: shell.elSubBody, root: shell.shadow });
      return;
    }
    const rgGroupSw = t.closest('[data-vs-rg-group-toggle]');
    if (rgGroupSw && regexGroup && regexMap) {
      const rows = buildSnapshotRegexRows(d.draft, regexScope, d.liveRegexNames?.[regexScope]);
      const group = getSnapshotRegexGroups(d.draft, regexScope, state.loadedPresetName, rows)
        ?.find(candidate => String(candidate.id) === regexGroup.dataset.vsRgGroup);
      if (group?.scripts.length) {
        const nextVal = rgGroupSw.getAttribute('aria-checked') !== 'true';
        for (const { id } of group.scripts) regexMap[id] = nextVal;
        markSnapshotDraftDirty(shell, d);
        preserveScrollPosition(rgGroupSw, renderSubpage, { scrollEl: shell.elSubBody, root: shell.shadow });
      }
      return;
    }
    const rgSw = t.closest('[data-vs-rg-toggle]');
    if (rgSw && regexMap) {
      const id = rgSw.dataset.vsRgToggle.slice(regexScope.length + 2);
      if (!Object.hasOwn(regexMap, id)) return;
      const nextVal = rgSw.getAttribute('aria-checked') !== 'true';
      regexMap[id] = nextVal;
      markSnapshotDraftDirty(shell, d);
      rgSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      rgSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
      const cntEl = shell.shadow.querySelector(`[data-vs-rg-count="${escAttr(regexScope)}"]`);
      if (cntEl) {
        const map = regexMap;
        const keys = Object.keys(map);
        const onCnt = keys.filter(k => map[k]).length;
        cntEl.textContent = `${onCnt}/${keys.length}`;
      }
      if (regexGroup) {
        const switches = Array.from(regexGroup.querySelectorAll('[data-vs-rg-toggle]'));
        const onCount = switches.filter(el => el.getAttribute('aria-checked') === 'true').length;
        const allOn = switches.length > 0 && onCount === switches.length;
        const partialOn = !allOn && onCount > 0 && onCount < switches.length;
        const badge = regexGroup.querySelector('[data-vs-rg-group-count]');
        if (badge) {
          badge.textContent = `${onCount}/${switches.length}`;
          badge.classList.toggle('accent', allOn);
          badge.classList.toggle('is-partial', partialOn);
        }
        const gSw = regexGroup.querySelector('[data-vs-rg-group-toggle]');
        if (gSw) {
          gSw.setAttribute('aria-checked', allOn ? 'true' : (partialOn ? 'mixed' : 'false'));
          gSw.classList.toggle('is-partial', partialOn);
        }
      }
      return;
    }
    const unbindCharBtn = t.closest('[data-vs-unbind-char]');
    if (unbindCharBtn) {
      const cid = unbindCharBtn.dataset.vsUnbindChar;
      if (cid && state.store.bindings.characters[cid] === d.snapshot.id) {
        const key = `unbind-scheme-characters:${d.snapshot.id}:${cid}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          shell.toast('再点一次解除绑定', 'warning');
          return;
        }
        shell.clearConfirm(key);
        delete state.store.bindings.characters[cid];
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        shell.toast('已解除该角色绑定', 'info');
      }
      return;
    }
    const unbindChatBtn = t.closest('[data-vs-unbind-chat]');
    if (unbindChatBtn) {
      const chatId = unbindChatBtn.dataset.vsUnbindChat;
      if (chatId && state.store.bindings.chats[chatId] === d.snapshot.id) {
        const key = `unbind-scheme-chats:${d.snapshot.id}:${chatId}`;
        if (!shell.isConfirmArmed(key)) {
          shell.armConfirm(key);
          shell.toast('再点一次解除绑定', 'warning');
          return;
        }
        shell.clearConfirm(key);
        delete state.store.bindings.chats[chatId];
        if (state.store.bindings.chatChars) delete state.store.bindings.chatChars[chatId];
        persistStore(state.store);
        renderSubpage();
        renderSnapshotsTab(shell, state);
        shell.toast('已解除该聊天绑定', 'info');
      }
      return;
    }
    if (t.closest('[data-vs-pick-theme]')) {
      shell.openSubpage({
        type: 'liveTheme',
        mode: 'pick-theme',
        subSeg: 'theme',
        title: '选择酒馆主题',
        emptyLabel: '不收录主题',
        themes: listInstalledThemes(),
        selectedName: d.draft.theme || '',
        themeAdapter: getEffectiveThemeAdapter(state.store?.settings?.ecosystem),
        query: '',
        category: '',
        themePage: 1,
        onSelect: name => {
          if (!name) {
            d.draft.theme = '';
            d.draft.scope.theme = false;
          } else {
            d.draft.theme = name;
            d.draft.scope.theme = true;
          }
          d.dirty = true;
        },
        onSyncBackground: bg => {
          if (!bg) return;
          d.draft.background = bg;
          d.draft.scope.background = true;
          d.dirty = true;
          shell.toast(`已同步勾选背景「${bg.name}」`, 'success');
        },
      });
      renderSubpage();
      return;
    }
    if (t.closest('[data-vs-pick-bg]')) {
      const bgPageDesc = {
        type: 'liveTheme',
        mode: 'pick-bg',
        subSeg: 'background',
        title: '选择酒馆背景',
        emptyLabel: '不收录背景',
        backgrounds: null,
        selectedName: d.draft.background?.name || '',
        query: '',
        bgPage: 1,
        onSelect: bg => {
          if (!bg) {
            d.draft.background = null;
            d.draft.scope.background = false;
          } else {
            d.draft.background = bg;
            d.draft.scope.background = true;
          }
          d.dirty = true;
        },
      };
      shell.openSubpage(bgPageDesc);
      renderSubpage();
      const bgs = await listAvailableBackgrounds();
      bgPageDesc.backgrounds = Array.isArray(bgs) ? bgs : [];
      if (shell.getSubpage() === bgPageDesc) renderLiveThemeResults(shell, state, bgPageDesc);
      return;
    }
    const hsScopeBtn = t.closest('[data-vs-hs-scope]');
    if (hsScopeBtn) {
      d.scriptScope = hsScopeBtn.dataset.vsHsScope || 'global';
      d.scriptScopeManual = true;
      preserveScrollPosition(hsScopeBtn, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      return;
    }
    const hsGroupFold = t.closest('[data-vs-hsg-fold]');
    if (hsGroupFold) {
      const fKey = hsGroupFold.dataset.vsHsgFold;
      const nextCollapsed = !(d.foldMap[fKey] === true);
      d.foldMap[fKey] = nextCollapsed;
      const box = hsGroupFold.closest('.snap-group-box');
      if (box) {
        box.classList.toggle('is-collapsed', nextCollapsed);
        hsGroupFold.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
      } else {
        preserveScrollPosition(hsGroupFold, () => renderSubpage(), { root: shell.shadow || shell.elSubBody });
      }
      return;
    }
    const hsSw = t.closest('[data-vs-hs-toggle]');
    if (hsSw && d.draft.helperScripts) {
      const [sc, id] = hsSw.dataset.vsHsToggle.split('::');
      if (!d.draft.helperScripts[sc]) d.draft.helperScripts[sc] = {};
      const nextVal = hsSw.getAttribute('aria-checked') !== 'true';
      d.draft.helperScripts[sc][id] = nextVal;
      markSnapshotDraftDirty(shell, d);
      hsSw.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      hsSw.closest('.snap-entry-row')?.classList.toggle('is-on', nextVal);
      const box = hsSw.closest('.snap-group-box');
      if (box) {
        const rows = Array.from(box.querySelectorAll('[data-vs-hs-toggle]'));
        const fOn = rows.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
        const cntEl = box.querySelector('[data-vs-hsg-count]');
        if (cntEl) cntEl.textContent = `${fOn}/${rows.length}`;
      }
      const totalBadge = shell.shadow.getElementById('snap-vs-hs-total-badge');
      if (totalBadge) {
        const allSw = Array.from(shell.elSubBody.querySelectorAll('[data-vs-hs-toggle]'));
        const totalOn = allSw.filter(sw => sw.getAttribute('aria-checked') === 'true').length;
        totalBadge.textContent = `${totalOn}/${allSw.length}`;
      }
      return;
    }
    if (t.closest('#snap-vs-pr-schemes-btn') || t.closest('[data-action="open-preset-schemes"]')) {
      ev.stopPropagation();
      const presetName = d.draft?.preset?.name || state.loadedPresetName || Host.getLoadedPresetName() || '';
      if (!presetName) {
        shell.toast('当前方案未关联预设', 'warning');
        return;
      }
      const getPromptsFromDraft = () => {
        const norm = (presetName === state.loadedPresetName ? state.currentPresetNorm : null)
          || Host.getPresetByNameNormalized(presetName, { disk: true })
          || { prompts: [] };
        const savedMap = d.draft?.preset?.prompts || {};
        return (norm.prompts || []).map(p => {
          const pid = p.id ?? p.identifier;
          return {
            ...p,
            enabled: pid != null && Object.prototype.hasOwnProperty.call(savedMap, pid)
              ? !!savedMap[pid]
              : !!p.enabled,
          };
        });
      };
      const getPresetNormFromDraft = () => {
        const norm = (presetName === state.loadedPresetName ? state.currentPresetNorm : null)
          || Host.getPresetByNameNormalized(presetName, { disk: true })
          || { prompts: [], groups: [], groupsById: {}, promptGroupMap: {} };
        const savedGroups = d.draft?.preset?.groups || {};
        const groups = (norm.groups || []).map(group => ({
          ...group,
          enabled: Object.hasOwn(savedGroups, group.id) ? !!savedGroups[group.id] : group.enabled !== false,
        }));
        return { ...norm, groups, groupsById: Object.fromEntries(groups.map(group => [group.id, group])) };
      };
      openPresetSchemesModal(shell, state, {
        presetName,
        getPrompts: getPromptsFromDraft,
        getPresetNorm: getPresetNormFromDraft,
        applyScheme: async scheme => {
          if (!d.draft.preset) d.draft.preset = { name: presetName, prompts: {} };
          const nextPrompts = { ...(d.draft.preset.prompts || {}) };
          let changed = 0;
          for (const [pid, en] of Object.entries(scheme?.prompts || {})) {
            const nextVal = !!en;
            if (nextPrompts[pid] !== nextVal) {
              nextPrompts[pid] = nextVal;
              changed += 1;
            }
          }
          d.draft.preset.prompts = nextPrompts;
          if (scheme?.groups && typeof scheme.groups === 'object') {
            const nextGroups = { ...(d.draft.preset.groups || {}) };
            for (const [gid, en] of Object.entries(scheme.groups)) {
              const nextVal = !!en;
              if (nextGroups[gid] !== nextVal) {
                nextGroups[gid] = nextVal;
                changed += 1;
              }
            }
            d.draft.preset.groups = nextGroups;
          }
          d.draft.scope.preset = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          return { changed };
        },
        onAfterApply: async () => {
          renderSubpage();
        },
        onSaveFullSnapshot: () => openSaveSnapshotSubpage(),
        signal,
      });
      return;
    }
    if (t.closest('#snap-vs-change-preset-btn') && glassSelector) {
      state.presets = Host.listPresets();
      glassSelector.open({
        title: '更换方案预设',
        items: buildPresetSelectorItems(state.presets, { loadedPresetName: d.draft.preset?.name || state.loadedPresetName }),
        selectedId: d.draft.preset?.name || '',
        showAvatar: false,
        alwaysSearch: true,
        allowEmpty: false,
        placeholder: '搜索要切换的预设…',
        onSelect: item => {
          if (!item?.id) return;
          const newNorm = Host.getPresetByNameNormalized(item.id, { disk: true });
          if (!newNorm) {
            shell.toast('未能读取所选预设文件', 'error');
            return;
          }
          const oldName = d.draft.preset?.name || '';
          const oldNorm = oldName && state.presets.includes(oldName)
            ? Host.getPresetByNameNormalized(oldName, { disk: true })
            : null;
          const plan = planPresetUpgrade(d.draft, oldNorm, item.id, newNorm);
          d.draft.preset = plan.updated.preset;
          d.draft.scope.preset = true;
          d.dirty = true;
          if (d.tokenStats) d.tokenStatsStale = true;
          d.foldMap = {};
          renderSubpage();
          shell.toast(`已切换方案预设为「${item.id}」（保存后生效）`, 'info');
        },
      });
      return;
    }
    if (t.closest('#snap-vs-save-as-btn')) {
      const copy = duplicateSnapshot(d.draft, state.store.snapshots.map(s => s.name));
      state.store.snapshots.unshift(copy);
      d.snapshot = copy;
      d.draft = structuredClone(copy);
      d.dirty = false;
      persistStore(state.store);
      renderSnapshotsTab(shell, state);
      renderSubpage();
      shell.toast(`已另存为新方案「${copy.name}」`, 'success');
      return;
    }
    if (t.closest('#snap-vs-save-btn')) {
      const idx = state.store.snapshots.findIndex(s => s.id === d.snapshot.id);
      if (idx >= 0) {
        d.draft.updatedAt = Date.now();
        state.store.snapshots[idx] = structuredClone(d.draft);
        d.snapshot = state.store.snapshots[idx];
        d.dirty = false;
        persistStore(state.store);
        shell.toast('已保存方案修改', 'success');
        renderSnapshotsTab(shell, state);
        renderSubpage();
      }
      return;
    }
    const applyRoleBtn = t.closest('[data-apply-role]');
    if (applyRoleBtn) {
      const cur = shouldSwitchSnapshotCharacter(d.draft, state.store.settings.defaultApply, d.switchChar);
      const nextVal = !cur;
      d.switchChar = nextVal;
      d.switchCharId = applyRoleBtn.dataset.applyRole || '';
      if (d.draft) d.draft.switchCharacter = nextVal;
      d.dirty = true;
      applyRoleBtn.setAttribute('aria-checked', String(nextVal));
      const saveBtn = shell.shadow.getElementById('snap-vs-save-btn');
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.add('primary');
      }
      return;
    }
    if (t.closest('#snap-vs-apply-btn')) {
      const effSwitch = d.switchChar ?? d.draft?.switchCharacter;
      const override = effSwitch === false
        ? false
        : (effSwitch === true ? (d.switchCharId || resolveSnapshotTargetCharId(d.draft, state.store.bindings)) : undefined);
      await requestApplySnapshot(d.draft, override);
      return;
    }
  }

  return handleSnapshotDetailClick;
}
