// Each event owns its lock; a rejected duplicate cannot release another action.
export function createActionGate() {
  let owner = null;
  let button = null;
  let wasDisabled = false;
  return {
    acquire(event) {
      if (owner) return false;
      owner = event;
      button = event.target?.closest?.('button');
      wasDisabled = !!button?.disabled;
      if (button) button.disabled = true;
      return true;
    },
    wasEnabled(target) { return target === button && owner ? !wasDisabled : !target?.disabled; },
    release(event) {
      if (owner !== event) return;
      if (button) button.disabled = wasDisabled;
      owner = null; button = null;
    },
  };
}
