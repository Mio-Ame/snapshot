export function captureEntryState(entries, captureStrategy) {
  const items = Object.values(entries || {}).filter(entry => entry?.uid !== undefined);
  const toggles = Object.fromEntries(items.map(entry => [String(entry.uid), !entry.disable]));
  const strategies = captureStrategy ? Object.fromEntries(items.map(entry => [
    String(entry.uid), entry.vectorized ? 'vectorized' : entry.constant ? 'constant' : 'selective',
  ])) : null;
  return { toggles, strategies };
}

export function applyEntryState(entries, toggles = {}, strategies = {}) {
  const byUid = new Map(Object.values(entries || {}).filter(entry => entry?.uid !== undefined)
    .map(entry => [String(entry.uid), entry]));
  const ids = new Set([...Object.keys(toggles), ...Object.keys(strategies)]);
  let changed = 0;
  let skipped = 0;
  // WHY: patch only recorded switch and trigger fields on the latest native entries.
  for (const uid of ids) {
    const entry = byUid.get(uid);
    if (!entry) { skipped++; continue; }
    let dirty = false;
    if (Object.hasOwn(toggles, uid) && Boolean(entry.disable) === Boolean(toggles[uid])) {
      entry.disable = !toggles[uid];
      dirty = true;
    }
    const mode = strategies[uid];
    if (['selective', 'constant', 'vectorized'].includes(mode)) {
      const constant = mode === 'constant';
      const vectorized = mode === 'vectorized';
      if (!!entry.constant !== constant || !!entry.vectorized !== vectorized) {
        entry.constant = constant;
        entry.vectorized = vectorized;
        dirty = true;
      }
    }
    if (dirty) changed++;
  }
  return { changed, skipped };
}

export function countMissingEnabledEntryStates(entries, toggles = {}, strategies = {}) {
  const existing = new Set(Object.values(entries || {}).filter(e => e?.uid !== undefined).map(e => String(e.uid)));
  return [...new Set([...Object.keys(toggles), ...Object.keys(strategies)])]
    .filter(uid => !existing.has(uid) && (!Object.hasOwn(toggles, uid) || Boolean(toggles[uid]))).length;
}
