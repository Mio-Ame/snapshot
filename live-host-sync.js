const EVENTS = [
  'CHAT_CHANGED', 'CHARACTER_EDITED', 'CHARACTER_DELETED', 'CHARACTER_RENAMED',
  'SETTINGS_UPDATED', 'OAI_PRESET_CHANGED_AFTER', 'WORLDINFO_UPDATED', 'WORLDINFO_SETTINGS_UPDATED',
  'PERSONA_CHANGED', 'PERSONA_UPDATED', 'PERSONA_RENAMED', 'PERSONA_CREATED', 'PERSONA_DELETED',
];

export function createLiveHostSync(eventSource, types, refresh, { delay = 150 } = {}) {
  const names = new Set(EVENTS.map(key => types[key]).filter(Boolean));
  const unsubscribe = eventSource.off || eventSource.removeListener;
  let session = null;
  let timer = null;
  let revision = 0;

  function schedule() {
    if (!session) return;
    clearTimeout(timer);
    const active = session;
    const pending = ++revision;
    timer = setTimeout(() => {
      timer = null;
      const isCurrent = () => session === active && revision === pending;
      // WHY: a host read may finish after the drawer closes or the active chat changes.
      if (isCurrent()) void refresh(isCurrent).catch(error => console.warn('[Snapshot] 状态同步失败', error));
    }, delay);
  }

  return {
    open() {
      if (!session) {
        session = {};
        if (typeof unsubscribe === 'function') {
          for (const name of names) eventSource.on(name, schedule);
        }
      }
      return session;
    },
    isOpenSession: token => token === session,
    close() {
      if (!session) return;
      session = null;
      clearTimeout(timer);
      timer = null;
      if (typeof unsubscribe === 'function') {
        for (const name of names) unsubscribe.call(eventSource, name, schedule);
      }
    },
  };
}
