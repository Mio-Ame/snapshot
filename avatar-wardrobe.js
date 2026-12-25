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
  let applyToken = 0;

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

  function paintDom() {
    if (typeof document === 'undefined') return;
    const ctx = typeof getHostContext === 'function' ? getHostContext() : {};
    if (active.charId && ctx.charId && active.charId !== ctx.charId) {
      clearOverride('char');
    }
    if (active.userId && ctx.userId && active.userId !== ctx.userId) {
      clearOverride('user');
    }
    if (active.charUrl) {
      document.querySelectorAll('#chat .mes[is_user="false"] .avatar img').forEach(img => {
        applyToImg(img, active.charUrl, 'char');
      });
    }
    if (active.userUrl) {
      document.querySelectorAll('#chat .mes[is_user="true"] .avatar img').forEach(img => {
        applyToImg(img, active.userUrl, 'user');
      });
      if (active.userId) {
        document.querySelectorAll('#user_avatar_block .avatar-container').forEach(card => {
          const aid = card.dataset?.avatarId || card.getAttribute('data-avatar-id') || '';
          if (aid === active.userId) {
            const img = card.querySelector('img');
            if (img) applyToImg(img, active.userUrl, 'user');
          }
        });
      }
    }
  }

  function ensureObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;
    if (observer && observedRoot === chatEl) return;
    if (observer) observer.disconnect();
    observer = new MutationObserver(() => {
      if (active.charUrl || active.userUrl) paintDom();
    });
    observer.observe(chatEl, { childList: true, subtree: true });
    observedRoot = chatEl;
  }

  function stopObserverIfIdle() {
    if (!active.charUrl && !active.userUrl && observer) {
      observer.disconnect();
      observer = null;
      observedRoot = null;
    }
  }

  function clearOverride(target = 'all') {
    if (target === 'all' || target === 'char') {
      restoreImgs('img[data-chrono-overlay-target="char"]');
      if (active.charUrl) {
        try { URL.revokeObjectURL(active.charUrl); } catch (_) {}
        active.charUrl = '';
      }
      active.charId = '';
    }
    if (target === 'all' || target === 'user') {
      restoreImgs('img[data-chrono-overlay-target="user"]');
      if (active.userUrl) {
        try { URL.revokeObjectURL(active.userUrl); } catch (_) {}
        active.userUrl = '';
      }
      active.userId = '';
    }
    stopObserverIfIdle();
  }

  async function applySchemeAvatars(avatars, { charId = '', userId = '' } = {}) {
    const rev = ++applyToken;
    if (!avatars || (!avatars.char && !avatars.user) || typeof loadBlob !== 'function') {
      clearOverride('all');
      return;
    }
    const [charBlob, userBlob] = await Promise.all([
      avatars.char?.blobKey ? loadBlob(avatars.char.blobKey).catch(() => null) : Promise.resolve(null),
      avatars.user?.blobKey ? loadBlob(avatars.user.blobKey).catch(() => null) : Promise.resolve(null),
    ]);
    if (rev !== applyToken) return;
    const ctx = typeof getHostContext === 'function' ? getHostContext() : {};
    if (charId && ctx.charId && ctx.charId !== charId) return;
    if (userId && ctx.userId && ctx.userId !== userId) return;

    clearOverride('all');
    if (charBlob && charId) {
      active.charUrl = URL.createObjectURL(charBlob);
      active.charId = charId;
    }
    if (userBlob && userId) {
      active.userUrl = URL.createObjectURL(userBlob);
      active.userId = userId;
    }
    if (active.charUrl || active.userUrl) {
      paintDom();
      ensureObserver();
    }
  }

  async function setSlotOverride(slot, blobKey, targetId) {
    if (slot !== 'char' && slot !== 'user') return;
    const rev = ++applyToken;
    if (!blobKey || !targetId || typeof loadBlob !== 'function') {
      clearOverride(slot);
      return;
    }
    const blob = await loadBlob(blobKey).catch(() => null);
    if (rev !== applyToken) return;
    if (!blob) {
      clearOverride(slot);
      return;
    }
    const ctx = typeof getHostContext === 'function' ? getHostContext() : {};
    if (slot === 'char' && ctx.charId && ctx.charId !== targetId) return;
    if (slot === 'user' && ctx.userId && ctx.userId !== targetId) return;
    clearOverride(slot);
    if (slot === 'char') {
      active.charUrl = URL.createObjectURL(blob);
      active.charId = targetId;
    } else {
      active.userUrl = URL.createObjectURL(blob);
      active.userId = targetId;
    }
    paintDom();
    ensureObserver();
  }

  function syncForHostContext() {
    if (!active.charUrl && !active.userUrl) return;
    paintDom();
  }

  return {
    applySchemeAvatars,
    setSlotOverride,
    clearOverride,
    syncForHostContext,
    hasActive: () => !!(active.charUrl || active.userUrl),
  };
}
