// Coalesce viewport work and cancel pending callbacks with the owning UI.
export function createFrameScheduler(callback, signal, request = requestAnimationFrame, cancel = cancelAnimationFrame) {
  let pending = null;
  const schedule = () => {
    if (signal?.aborted || pending !== null) return;
    pending = request(() => { pending = null; if (!signal?.aborted) callback(); });
  };
  signal?.addEventListener('abort', () => { if (pending !== null) cancel(pending); pending = null; }, { once: true });
  return schedule;
}
