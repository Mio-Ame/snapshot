import { resolveWorldbookScopes, resolveSnapshotTargetCharId } from './core.js';
import { Host, buildCombinedCharNameMap, getOrganizerSettings } from './api.js';
import { resolveWorldbookDisplayLabel } from './worldbook-display.js';
import {
  buildActualPromptBreakdown,
  collectCharacterTokensText,
  collectPresetTokensText,
  collectWorldbookTokensSplit,
  computeTokenBreakdown,
  computeTokenBreakdownAsync,
  createCachedTokenCounter,
} from './token-stats.js';
import { renderTokenCardContent, renderTokenMicroBar } from './dashboard.js';
import { buildSnapshotTokenParts } from './subpages.js';

export function createDrawerTokenStats(shell, state, {
  getCachedBookEntries,
  setCachedBookEntries,
  signal,
}) {
  const tokenCounter = createCachedTokenCounter(text => Host.countTokens(text));
  let tokenTimer = null;
  let liveTokenSeq = 0;
  let snapTokenSeq = 0;

  const liveBookStatusMap = new Map();
  const embeddedBookFallbackMap = new Map();

  function normalizeEmbeddedCharacterBookEntries(characterBook) {
    const rawEntries = characterBook?.entries;
    if (!rawEntries) return [];
    const arr = Array.isArray(rawEntries) ? rawEntries : Object.values(rawEntries);
    return arr
      .filter(e => e && typeof e === 'object')
      .map((e, idx) => ({
        uid: e.uid ?? e.id ?? idx,
        name: String(e.comment || e.name || `条目 #${e.uid ?? idx}`),
        enabled: typeof e.enabled === 'boolean' ? e.enabled : !e.disable,
        content: String(e.content || ''),
        constant: e.constant === true,
        strategyType: e.vectorized ? 'vectorized' : (e.constant ? 'constant' : 'selective'),
      }));
  }

  function getLiveMountedWorldbooksList() {
    const primaryBook = state.charWorldbooks?.primary || '';
    const addSet = new Set(Array.isArray(state.charWorldbooks?.additional) ? state.charWorldbooks.additional : []);
    const globalSet = new Set(Array.isArray(state.globalWorldbooks) ? state.globalWorldbooks : []);
    const chatBook = state.chatWorldbook || '';
    const personaBook = state.currentPersona?.lorebook || '';
    const mounted = Array.from(new Set([
      primaryBook,
      ...addSet,
      ...globalSet,
      chatBook,
      personaBook,
    ].filter(Boolean)));
    return { primaryBook, addSet, globalSet, chatBook, personaBook, mounted };
  }

  function buildLiveTokenParts({ statusOverrides = null, fallbackEntriesMap = null } = {}) {
    const { primaryBook, addSet, globalSet, chatBook, personaBook, mounted } = getLiveMountedWorldbooksList();
    const org = getOrganizerSettings();
    const charNameMap = buildCombinedCharNameMap(org);
    const worldbooks = [];
    for (const bk of mounted) {
      const role = bk === primaryBook
        ? 'primary'
        : addSet.has(bk)
          ? 'additional'
          : globalSet.has(bk)
            ? 'global'
            : bk === chatBook
              ? 'chat'
              : 'persona';
      const displayName = resolveWorldbookDisplayLabel(bk, charNameMap, 'role', org).primary || bk;
      const cached = getCachedBookEntries(bk);
      const fallbackEntries = fallbackEntriesMap?.get?.(bk) || embeddedBookFallbackMap.get(bk) || null;
      const entries = Array.isArray(cached) ? cached : (Array.isArray(fallbackEntries) ? fallbackEntries : null);
      if (!entries) {
        const st = statusOverrides?.get?.(bk) || liveBookStatusMap.get(bk) || 'loading';
        worldbooks.push({ name: bk, displayName, role, constantText: '', greenText: '', constantCount: 0, greenCount: 0, totalEntries: 0, status: st === 'unreadable' ? 'unreadable' : 'loading' });
        continue;
      }
      const split = collectWorldbookTokensSplit(entries);
      worldbooks.push({
        name: bk,
        displayName,
        role,
        constantText: split.constantText,
        greenText: split.greenText,
        constantCount: split.constantEntryCount,
        greenCount: split.greenEntryCount,
        totalEntries: entries.length,
        status: 'ready',
      });
    }
    const activePresetNorm = state.currentPresetNorm || state.livePresetNorm;
    const presetText = collectPresetTokensText(activePresetNorm?.prompts || [], { groupsById: activePresetNorm?.groupsById, promptGroupMap: activePresetNorm?.promptGroupMap });
    const charDetails = state.charInfo?.id && state.chatId ? Host.getCharacterDetails(state.charInfo.id) : null;
    const characterText = collectCharacterTokensText(charDetails);
    const personaText = String(state.currentPersona?.description || '');
    const chatHistory = state.chatId ? (Host.getActiveChatHistoryText?.() || '') : '';
    const otherInject = state.chatId ? (Host.getAuthorsNoteText?.() || '') : '';
    return {
      preset: presetText,
      character: characterText,
      persona: personaText,
      chatHistory,
      otherInject,
      worldbooks,
      mountedBookCount: mounted.length,
      includeChat: true,
    };
  }

  function patchLiveTokenBarInPlace() {
    const existing = shell.shadow?.getElementById?.('snap-token-bar')
      || shell.elBody?.querySelector?.('#snap-token-bar')
      || shell.elToolbar?.querySelector?.('#snap-token-bar');
    if (!existing || !state.liveTokenStats) return;
    const scrollEl = shell.elContentScroll;
    const prevRect = existing.getBoundingClientRect?.();
    const scrollRect = scrollEl?.getBoundingClientRect?.();
    const prevH = prevRect?.height || 0;
    // Only compensate scrollTop when the token bar is already scrolled completely ABOVE the viewport;
    // when the user is looking at & tapping it, keep its top edge anchored in place.
    const isAboveViewport = Boolean(scrollEl && scrollEl.scrollTop > 0 && prevRect && scrollRect && prevRect.bottom <= scrollRect.top + 1);
    const tpl = document.createElement('div');
    tpl.innerHTML = renderTokenMicroBar(state.liveTokenStats, !!state.tokenBarExpanded, {
      viewMode: state.tokenViewMode || 'estimate',
      actualStats: state.lastActualTokenStats || null,
      wbExpanded: !!state.tokenWbExpanded,
      interactive: true,
      expandedTokenBooks: state.tokenExpandedBooks,
      tokenShowAllEntries: state.tokenShowAllEntries,
      bookEntriesMap: state.bookEntriesCache,
    }).trim();
    const nextEl = tpl.firstElementChild;
    if (nextEl) {
      existing.replaceWith(nextEl);
      if (isAboveViewport && prevH > 0) {
        const nextH = nextEl.getBoundingClientRect?.().height || 0;
        const delta = nextH - prevH;
        if (Math.abs(delta) > 0.5) {
          scrollEl.scrollTop = Math.max(0, scrollEl.scrollTop + delta);
        }
      }
    }
  }

  async function loadMissingWorldbooksForTokenStats(bookNames, { primaryBook = '', charId = '', isStillValid = () => true, statusMap = liveBookStatusMap } = {}) {
    const missing = bookNames.filter(bk => bk && !Array.isArray(getCachedBookEntries(bk)));
    if (!missing.length) return false;
    missing.forEach(bk => {
      if (statusMap.get(bk) !== 'unreadable') statusMap.set(bk, 'loading');
    });
    let changed = false;
    const maxConc = Math.min(4, Math.max(1, missing.length));
    let nextIdx = 0;
    const runWorker = async () => {
      while (nextIdx < missing.length) {
        const bk = missing[nextIdx++];
        if (!isStillValid()) return;
        try {
          const res = typeof Host.fetchWorldbookEntriesResult === 'function'
            ? await Host.fetchWorldbookEntriesResult(bk)
            : { ok: true, entries: await Host.getWorldbookEntries(bk) };
          if (!isStillValid()) return;
          if (res?.ok && Array.isArray(res.entries)) {
            setCachedBookEntries(bk, res.entries);
            statusMap.set(bk, 'ready');
            embeddedBookFallbackMap.delete(bk);
            changed = true;
            continue;
          }
        } catch (_) {
          // Fall through to embedded fallback / unreadable status.
        }
        if (!isStillValid()) return;
        if (bk === primaryBook && charId && typeof Host.fetchRawCharacterCard === 'function') {
          try {
            const rawCard = await Host.fetchRawCharacterCard(charId);
            if (!isStillValid()) return;
            const embedded = normalizeEmbeddedCharacterBookEntries(rawCard?.character_book);
            if (embedded.length) {
              embeddedBookFallbackMap.set(bk, embedded);
              statusMap.set(bk, 'ready');
              changed = true;
              continue;
            }
          } catch (_) {
            // Ignore card fallback errors.
          }
        }
        statusMap.set(bk, 'unreadable');
        changed = true;
      }
    };
    await Promise.all(Array.from({ length: maxConc }, runWorker));
    return changed;
  }

  function scheduleLiveTokenStats(isCurrent = () => true) {
    const { mounted, primaryBook } = getLiveMountedWorldbooksList();
    const statusOverrides = new Map();
    const missing = [];
    for (const bk of mounted) {
      if (!Array.isArray(getCachedBookEntries(bk)) && !embeddedBookFallbackMap.has(bk)) {
        statusOverrides.set(bk, 'loading');
        missing.push(bk);
      }
    }
    if (!state.liveTokenStats) {
      const initialParts = buildLiveTokenParts({ statusOverrides });
      state.liveTokenStats = computeTokenBreakdown(initialParts);
    }
    const seq = ++liveTokenSeq;
    const isStillValid = () => seq === liveTokenSeq && !signal.aborted && isCurrent();
    if (tokenTimer) { window.clearTimeout(tokenTimer); tokenTimer = null; }
    tokenTimer = window.setTimeout(async () => {
      tokenTimer = null;
      try {
        if (!isStillValid()) return;
        if (missing.length) {
          if (state.tab === 'snapshots' && (!state.liveTokenStats || state.liveTokenStats.approx)) {
            patchLiveTokenBarInPlace();
          }
          await loadMissingWorldbooksForTokenStats(missing, {
            primaryBook,
            charId: state.charInfo?.id || '',
            isStillValid,
            statusMap: liveBookStatusMap,
          });
          if (!isStillValid()) return;
        }
        const readyParts = buildLiveTokenParts();
        const stats = await computeTokenBreakdownAsync(readyParts, tokenCounter);
        if (!isStillValid()) return;
        state.liveTokenStats = stats;
        if (state.tab === 'snapshots') patchLiveTokenBarInPlace();
      } catch (err) {
        console.error('[Chrono] live token stats error:', err);
      }
    }, 180);
  }

  function patchSnapshotTokenCardInPlace(d) {
    if (!d || d.type !== 'viewSnapshot' || !d.tokenStats) return;
    const card = shell.shadow?.getElementById?.('snap-vs-token-card');
    if (!card) return;
    const bodyEl = card.querySelector('.snap-token-bar-body');
    if (bodyEl) {
      const subBody = shell.elSubBody;
      const prevH = bodyEl.getBoundingClientRect?.().height || 0;
      const cardRect = card.getBoundingClientRect?.();
      const subRect = subBody?.getBoundingClientRect?.();
      const isAboveViewport = Boolean(subBody && subBody.scrollTop > 0 && cardRect && subRect && cardRect.bottom <= subRect.top + 1);
      bodyEl.classList.toggle('is-refreshing', !!d.tokenStatsStale);
      bodyEl.innerHTML = renderTokenCardContent(d.tokenStats, {
        mode: 'static',
        wbExpanded: !!d.tokenWbExpanded,
        wbToggleAttr: 'data-vs-token-wb-toggle="1"',
      });
      if (isAboveViewport && prevH > 0) {
        const nextH = bodyEl.getBoundingClientRect?.().height || 0;
        const delta = nextH - prevH;
        if (Math.abs(delta) > 0.5) {
          subBody.scrollTop = Math.max(0, subBody.scrollTop + delta);
        }
      }
    }
  }

  function refreshSnapshotTokenStats(d) {
    if (!d || d.type !== 'viewSnapshot') return;
    const snap = d.draft || d.snapshot;
    if (!snap) return;
    const entryKeys = resolveWorldbookScopes(snap.scope).any && snap.worldbooks?.entries
      ? Object.keys(snap.worldbooks.entries).filter(Boolean)
      : [];
    const snapStatusMap = state.snapshotBookStatusMap instanceof Map
      ? state.snapshotBookStatusMap
      : (state.snapshotBookStatusMap = new Map());
    const missing = entryKeys.filter(bk => !Array.isArray(getCachedBookEntries(bk)));
    missing.forEach(bk => {
      if (snapStatusMap.get(bk) !== 'unreadable') snapStatusMap.set(bk, 'loading');
    });

    if (!d.tokenStats) {
      const parts = buildSnapshotTokenParts(snap, state);
      d.tokenStats = computeTokenBreakdown(parts);
    }
    d.tokenStatsStale = true;
    const seq = ++snapTokenSeq;
    const isStillValid = () => seq === snapTokenSeq && !signal.aborted && shell.getSubpage() === d;
    void (async () => {
      try {
        if (missing.length) {
          patchSnapshotTokenCardInPlace(d);
          const primaryBook = snap.worldbooks?.char?.primary || '';
          const targetCharId = resolveSnapshotTargetCharId(snap, state?.store?.bindings) || '';
          await loadMissingWorldbooksForTokenStats(missing, {
            primaryBook,
            charId: targetCharId,
            isStillValid,
            statusMap: snapStatusMap,
          });
          if (!isStillValid()) return;
        }
        const nextParts = buildSnapshotTokenParts(snap, state);
        const stats = await computeTokenBreakdownAsync(nextParts, tokenCounter);
        if (!isStillValid()) return;
        d.tokenStats = stats;
        d.tokenStatsStale = false;
        patchSnapshotTokenCardInPlace(d);
      } catch (err) {
        console.error('[Chrono] snapshot token stats error:', err);
        if (isStillValid()) {
          d.tokenStatsStale = false;
          patchSnapshotTokenCardInPlace(d);
        }
      }
    })();
  }

  function onGenerateAfterData(data) {
    if (!data || data.dryRun) return;
    const parts = buildLiveTokenParts();
    const messages = Array.isArray(data.prompt) ? data.prompt : null;
    const promptString = typeof data.prompt === 'string' ? data.prompt : '';
    if (!messages && !promptString) return;
    state.lastPromptCapture = {
      messages,
      promptString,
      presetText: parts.preset,
      characterText: parts.character,
      personaText: parts.persona,
      timestamp: Date.now(),
    };
    state.lastActualTokenStats = buildActualPromptBreakdown({
      ...state.lastPromptCapture,
      replyText: '',
      counter: tokenCounter,
    });
    if (state.open && state.tab === 'snapshots') patchLiveTokenBarInPlace();
  }

  function onMessageReceived() {
    if (!state.lastPromptCapture) return;
    const fullChat = Host.getActiveChatHistoryText?.() || '';
    const lastLine = fullChat.split('\n').filter(Boolean).pop() || '';
    state.lastActualTokenStats = buildActualPromptBreakdown({
      ...state.lastPromptCapture,
      replyText: lastLine,
      counter: tokenCounter,
    });
    if (state.open && state.tab === 'snapshots') patchLiveTokenBarInPlace();
  }

  function disposeTokenStats() {
    if (tokenTimer) { window.clearTimeout(tokenTimer); tokenTimer = null; }
    tokenCounter.clear();
  }

  return {
    scheduleLiveTokenStats, refreshSnapshotTokenStats, patchLiveTokenBarInPlace,
    patchSnapshotTokenCardInPlace, onGenerateAfterData, onMessageReceived,
    disposeTokenStats,
  };
}
