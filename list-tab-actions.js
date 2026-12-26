import {
  renderFooter,
  renderPresetBody,
  renderPresetTab,
  renderRegexBody,
  renderRegexTab,
  renderWorldbookBody,
} from './tabs.js';
import { formatUserError } from './core.js';
import { bindImeSearchRoot } from './ime-search.js';

export function bindListTabEvents(shell, state, services, signal) {
  const { Host, getCachedBookEntries, syncPresetViewData, refreshAll, clearPresetDirty } = services;

  // IME-safe non-destructive search binding: updates ONLY the list body, never the toolbar/<input>.
  const ctrl = bindImeSearchRoot(shell.elToolbar, {
    debounceMs: 120,
    signal,
    matchInput: el => el?.id === 'snap-wb-search' || el?.id === 'snap-pr-search' || el?.id === 'snap-rg-search',
    onFilter: (el, val) => {
      if (el.id === 'snap-wb-search') {
        state.wbEntrySearch = val;
        state.wbEntryPage = 1;
        renderWorldbookBody(shell, state, getCachedBookEntries(state.activeBook) || []);
      } else if (el.id === 'snap-pr-search') {
        state.presetSearch = val;
        renderPresetBody(shell, state);
      } else if (el.id === 'snap-rg-search') {
        state.regexSearch = val;
        renderRegexBody(shell, state);
      }
    },
  });

  shell.elToolbar.addEventListener('click', async event => {
    const target = event.target;
    if (target.closest('#snap-pr-back-cur-btn')) {
      state.viewPresetName = '';
      shell.clearConfirm('preset-switch');
      state.expandedPresetIds.clear();
      syncPresetViewData();
      renderPresetTab(shell, state);
      renderFooter(shell, state);
      return;
    }
    if (target.closest('#snap-pr-use-btn')) {
      const key = 'preset-switch';
      if (!shell.isConfirmArmed(key)) {
        shell.armConfirm(key);
        renderPresetTab(shell, state);
        return;
      }
      shell.clearConfirm(key);
      try {
        if (!await Host.selectPresetByName(state.viewPresetName)) throw new Error('未找到目标预设');
        state.viewPresetName = '';
        state.expandedPresetIds.clear();
        state.presetEntryDrafts?.clear?.();
        state.presetEntryBaselines?.clear?.();
        clearPresetDirty();
        await refreshAll(false);
        shell.toast('已切换当前预设', 'success');
      } catch (error) {
        console.error('[Chrono]', error);
        shell.toast(`切换预设失败：${formatUserError(error, '请稍后重试')}`, 'error');
      }
    }
  }, { signal });

  return ctrl;
}
