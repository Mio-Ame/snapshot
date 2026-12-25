// Unified navigation history stack for 时匣 · Chrono.
// Zero DOM / SillyTavern host dependencies — unit-testable in Node ESM.

export function createNavStack() {
  const stack = [];

  function cloneEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    return {
      view: String(entry.view || 'home'),
      subTab: String(entry.subTab || ''),
      params: entry.params && typeof entry.params === 'object' ? { ...entry.params } : null,
      scrollTop: Math.max(0, Number(entry.scrollTop) || 0),
    };
  }

  return {
    pushView(route) {
      const clean = cloneEntry(route);
      if (!clean) return 0;
      const top = stack[stack.length - 1];
      if (top && top.view === clean.view && top.subTab === clean.subTab && JSON.stringify(top.params) === JSON.stringify(clean.params)) {
        top.scrollTop = clean.scrollTop;
        return stack.length;
      }
      stack.push(clean);
      return stack.length;
    },
    popView() {
      if (!stack.length) return { view: 'home', subTab: '', params: null, scrollTop: 0 };
      return stack.pop();
    },
    peekView() {
      return stack.length ? { ...stack[stack.length - 1] } : null;
    },
    size() {
      return stack.length;
    },
    clear() {
      stack.length = 0;
    },
  };
}
