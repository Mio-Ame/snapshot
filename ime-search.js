// IME-safe debounced search & composition tracking helpers.
// Zero SillyTavern host or DOM-global dependencies — unit-testable in Node ESM.

export function isEventComposing(ev, composingSet = null) {
  if (ev?.isComposing) return true;
  if (ev?.keyCode === 229) return true;
  if (composingSet && ev?.target && composingSet.has(ev.target)) return true;
  return false;
}

export function createImeSearchController({
  debounceMs = 120,
  onFilter,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = id => clearTimeout(id),
} = {}) {
  const composing = new WeakSet();
  const timers = new Map();

  function clearPending(el) {
    if (!timers.has(el)) return;
    clearTimer(timers.get(el));
    timers.delete(el);
  }

  function flushNow(el, value) {
    clearPending(el);
    if (typeof onFilter === 'function') {
      onFilter(el, value !== undefined ? value : (el?.value ?? ''));
    }
  }

  return {
    handleCompositionStart(ev) {
      const el = ev?.target;
      if (!el) return;
      composing.add(el);
      clearPending(el);
    },
    handleCompositionEnd(ev) {
      const el = ev?.target;
      if (!el) return;
      composing.delete(el);
      flushNow(el, el.value);
    },
    handleInput(ev) {
      const el = ev?.target;
      if (!el) return;
      if (isEventComposing(ev, composing)) return;
      clearPending(el);
      const val = el.value ?? '';
      if (debounceMs <= 0) {
        flushNow(el, val);
        return;
      }
      const timerId = setTimer(() => {
        timers.delete(el);
        if (composing.has(el)) return;
        if (typeof onFilter === 'function') onFilter(el, el.value ?? val);
      }, debounceMs);
      timers.set(el, timerId);
    },
    isComposing(el) {
      return !!(el && composing.has(el));
    },
    flush(el) {
      if (!el) return;
      if (composing.has(el)) return;
      flushNow(el, el.value);
    },
    cancel(el) {
      if (el) clearPending(el);
    },
    cancelAll() {
      timers.forEach(id => clearTimer(id));
      timers.clear();
    },
  };
}

export function bindImeSearchRoot(rootEl, {
  debounceMs = 120,
  matchInput,
  onFilter,
  signal,
  setTimer,
  clearTimer,
} = {}) {
  if (!rootEl || typeof rootEl.addEventListener !== 'function') {
    return { cancelAll() {}, isComposing: () => false };
  }
  const matches = typeof matchInput === 'function' ? matchInput : () => false;
  const ctrl = createImeSearchController({ debounceMs, onFilter, setTimer, clearTimer });
  const opts = signal ? { signal } : undefined;

  rootEl.addEventListener('compositionstart', ev => {
    if (!matches(ev?.target)) return;
    ctrl.handleCompositionStart(ev);
  }, opts);

  rootEl.addEventListener('compositionend', ev => {
    if (!matches(ev?.target)) return;
    ctrl.handleCompositionEnd(ev);
  }, opts);

  rootEl.addEventListener('input', ev => {
    if (!matches(ev?.target)) return;
    ctrl.handleInput(ev);
  }, opts);

  return ctrl;
}
