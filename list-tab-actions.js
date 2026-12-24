import { renderFooter, renderPresetTab, renderRegexTab, renderWorldbookTab } from './tabs.js';

function restoreInputFocus(shell, id) {
  const input = shell.shadow.getElementById(id);
  if (!input) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

export function bindListTabEvents(shell, state, services, signal) {
  const { Host, getCachedBookEntries, syncPresetViewData } = services;

  shell.elToolbar.addEventListener('input', event => {
    const input = event.target;
    if (input.id === 'snap-wb-search') {
      state.wbEntrySearch = input.value;
      renderWorldbookTab(shell, state, getCachedBookEntries(state.activeBook) || []);
      restoreInputFocus(shell, input.id);
    } else if (input.id === 'snap-pr-search') {
      state.presetSearch = input.value;
      renderPresetTab(shell, state);
      restoreInputFocus(shell, input.id);
    } else if (input.id === 'snap-rg-search') {
      state.regexSearch = input.value;
      renderRegexTab(shell, state);
      restoreInputFocus(shell, input.id);
    }
  }, { signal });

  shell.elToolbar.addEventListener('click', async event => {
    const target = event.target;
    if (target.closest('#snap-pr-back-cur-btn')) {
      state.viewPresetName = '';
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
        await Host.selectPresetByName(state.viewPresetName);
        state.viewPresetName = '';
        state.expandedPresetIds.clear();
        syncPresetViewData();
        renderPresetTab(shell, state);
        renderFooter(shell, state);
        shell.toast('已切换当前预设', 'success');
      } catch (error) {
        shell.toast(`切换预设失败：${error?.message || error}`, 'error');
      }
    }
  }, { signal });
}
