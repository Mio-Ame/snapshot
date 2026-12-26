// Scheme-specific avatar wardrobe schema helpers & read-only host avatar overlay.
// Pure sanitizers are host- & DOM-free for Node ESM unit testing.

export const MAX_WARDROBE_ITEMS = 60;

export function sanitizeWardrobeList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim().slice(0, 80);
    const blobKey = String(item.blobKey || '').trim().slice(0, 140);
    const target = item.target === 'user' ? 'user' : (item.target === 'char' ? 'char' : '');
    if (!id || !blobKey || !target || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      target,
      name: String(item.name || '未命名头像').trim().slice(0, 60),
      blobKey,
      createdAt: Number(item.createdAt) || Date.now(),
    });
    if (out.length >= MAX_WARDROBE_ITEMS) break;
  }
  return out;
}

export function sanitizeSnapshotAvatars(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleanSlot = slot => {
    if (!slot || typeof slot !== 'object') return null;
    const blobKey = String(slot.blobKey || '').trim().slice(0, 140);
    if (!blobKey) return null;
    return {
      wardrobeId: String(slot.wardrobeId || '').trim().slice(0, 80),
      blobKey,
      name: String(slot.name || '').trim().slice(0, 60),
    };
  };
  const char = cleanSlot(raw.char);
  const user = cleanSlot(raw.user);
  if (!char && !user) return null;
  return { ...(char ? { char } : {}), ...(user ? { user } : {}) };
}

export function createAvatarOverlayController({ getHostContext, loadBlob } = {}) {
  const active = {
    charUrl: '',
    userUrl: '',
    charId: '',
    userId: '',
  };
  let observer = null;
  let observedRoot = null;
  const slotRevision = { char: 0, user: 0 };
  let paintFrame = null;
  const pendingNodes = new Set();
  const charSelector = '#chat .mes[is_user="false"] .avatar img';
  const userSelector = '#chat .mes[is_user="true"] .avatar img';

  function restoreImgs(selector) {
    if (typeof document === 'undefined') return;
    document.querySelectorAll(selector).forEach(img => {
      if (img.dataset?.chronoOrigSrc !== undefined) {
        img.src = img.dataset.chronoOrigSrc;
        delete img.dataset.chronoOrigSrc;
        delete img.dataset.chronoOverlayTarget;
      }
    });
  }

  function applyToImg(img, url, target) {
    if (!img || !url) return;
    if (img.dataset.chronoOrigSrc === undefined) {
      img.dataset.chronoOrigSrc = img.getAttribute('src') || '';
    }
    img.dataset.chronoOverlayTarget = target;
    if (img.getAttribute('src') !== url) {
      img.src = url;
    }
  }

  function paintDom(nodes) {
    if (typeof document === 'undefined') return;
    const ctx = getHostContext?.() || {};
    if (active.charId && ctx.charId && active.charId !== ctx.charId) clearOverride('char');
    if (active.userId && ctx.userId && active.userId !== ctx.userId) clearOverride('user');
    if (nodes) {
      for (const img of nodes) {
        if (!img.isConnected) continue;
        if (active.charUrl && img.matches(charSelector)) applyToImg(img, active.charUrl, 'char');
        else if (active.userUrl && img.matches(userSelector)) applyToImg(img, active.userUrl, 'user');
      }
      return;
    }
    if (active.charUrl) document.querySelectorAll(charSelector).forEach(img => applyToImg(img, active.charUrl, 'char'));
    if (active.userUrl) {
      document.querySelectorAll(userSelector).forEach(img => applyToImg(img, active.userUrl, 'user'));
      document.querySelectorAll('#user_avatar_block .avatar-container').forEach(card => {
        if (active.userId && card.dataset.avatarId === active.userId) {
          applyToImg(card.querySelector('img'), active.userUrl, 'user');
        }
      });
    }
  }

  function cancelPaint() {
    if (paintFrame !== null) cancelAnimationFrame(paintFrame);
    paintFrame = null;
    pendingNodes.clear();
  }

  function ensureObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    if (observer && observedRoot === chatEl) return;
    observer?.disconnect();
    cancelPaint();
    observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches('img')) pendingNodes.add(node);
          else node.querySelectorAll('img').forEach(img => pendingNodes.add(img));
        }
      }
      if (paintFrame !== null || !pendingNodes.size) return;
      paintFrame = requestAnimationFrame(() => {
        paintFrame = null;
        const nodes = Array.from(pendingNodes);
        pendingNodes.clear();
        paintDom(nodes);
      });
    });
    observer.observe(chatEl, { childList: true, subtree: true });
    observedRoot = chatEl;
  }

  function stopObserverIfIdle() {
    if (!active.charUrl && !active.userUrl && observer) {
      observer.disconnect();
      observer = null;
      observedRoot = null;
      cancelPaint();
    }
  }

  function removeSlot(slot) {
    restoreImgs(`img[data-chrono-overlay-target="${slot}"]`);
    const urlKey = `${slot}Url`;
    if (active[urlKey]) URL.revokeObjectURL(active[urlKey]);
    active[urlKey] = '';
    active[`${slot}Id`] = '';
  }

  function clearOverride(target = 'all') {
    for (const slot of ['char', 'user']) {
      if (target !== 'all' && target !== slot) continue;
      slotRevision[slot]++;
      removeSlot(slot);
    }
    stopObserverIfIdle();
  }

  async function setSlotOverride(slot, blobKey, targetId) {
    if (slot !== 'char' && slot !== 'user') return;
    const revision = ++slotRevision[slot];
    const blob = blobKey && targetId && typeof loadBlob === 'function'
      ? await loadBlob(blobKey).catch(() => null)
      : null;
    if (revision !== slotRevision[slot]) return;
    const currentId = getHostContext?.()?.[`${slot}Id`];
    if (targetId && currentId && currentId !== targetId) return;

    removeSlot(slot);
    if (blob) {
      active[`${slot}Url`] = URL.createObjectURL(blob);
      active[`${slot}Id`] = targetId;
      paintDom();
      ensureObserver();
    } else {
      stopObserverIfIdle();
    }
  }

  async function applySchemeAvatars(avatars, { charId = '', userId = '' } = {}) {
    await Promise.all([
      setSlotOverride('char', avatars?.char?.blobKey, charId),
      setSlotOverride('user', avatars?.user?.blobKey, userId),
    ]);
  }

  function syncForHostContext() {
    if (!active.charUrl && !active.userUrl) return;
    paintDom();
    ensureObserver();
  }

  return {
    applySchemeAvatars,
    setSlotOverride,
    clearOverride,
    syncForHostContext,
    hasActive: () => !!(active.charUrl || active.userUrl),
  };
}
