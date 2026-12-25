// Pure diff engine & comparison models for Chrono Version Diff Modal
// Inspired by Worldbook Organizer's panel-stitch-diff.js (zero DOM dependencies).

function normTextKey(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function splitLines(text) {
  const s = String(text ?? '');
  if (!s) return [];
  return s.replace(/\r\n?/g, '\n').split('\n');
}

function tokenizeInline(line) {
  const s = String(line ?? '');
  if (!s) return [];
  // Keep whitespace, words, punctuation, and individual CJK/emoji chars cleanly for crisp inline diffs.
  return s.match(/[\u4e00-\u9fa5]|[A-Za-z0-9_]+|\s+|[^\s]/g) || [s];
}

export function computeInlineDiff(oldLine, newLine, { maxTokens = 260 } = {}) {
  const a = tokenizeInline(oldLine);
  const b = tokenizeInline(newLine);
  if (!a.length && !b.length) return { oldSegs: [], newSegs: [] };
  if (oldLine === newLine) {
    return {
      oldSegs: [{ type: 'eq', text: oldLine }],
      newSegs: [{ type: 'eq', text: newLine }],
    };
  }

  // Trim shared prefix and suffix first for fast O(N) common cases.
  let p = 0;
  const minLen = Math.min(a.length, b.length);
  while (p < minLen && a[p] === b[p]) p += 1;
  let s = 0;
  while (s < minLen - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s += 1;

  const midA = a.slice(p, a.length - s);
  const midB = b.slice(p, b.length - s);
  const prefixText = a.slice(0, p).join('');
  const suffixText = a.slice(a.length - s).join('');

  const pushSeg = (arr, type, text) => {
    if (!text) return;
    if (arr.length && arr[arr.length - 1].type === type) arr[arr.length - 1].text += text;
    else arr.push({ type, text });
  };

  const oldSegs = [];
  const newSegs = [];
  pushSeg(oldSegs, 'eq', prefixText);
  pushSeg(newSegs, 'eq', prefixText);

  if (midA.length * midB.length > maxTokens * maxTokens || midA.length + midB.length > maxTokens * 2) {
    pushSeg(oldSegs, 'del', midA.join(''));
    pushSeg(newSegs, 'add', midB.join(''));
  } else if (midA.length && midB.length) {
    const m = midA.length;
    const n = midB.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < m || j < n) {
      if (i < m && j < n && midA[i] === midB[j]) {
        pushSeg(oldSegs, 'eq', midA[i]);
        pushSeg(newSegs, 'eq', midB[j]);
        i += 1;
        j += 1;
      } else if (i < m && (j === n || dp[i + 1][j] >= dp[i][j + 1])) {
        pushSeg(oldSegs, 'del', midA[i]);
        i += 1;
      } else {
        pushSeg(newSegs, 'add', midB[j]);
        j += 1;
      }
    }
  } else {
    pushSeg(oldSegs, 'del', midA.join(''));
    pushSeg(newSegs, 'add', midB.join(''));
  }

  pushSeg(oldSegs, 'eq', suffixText);
  pushSeg(newSegs, 'eq', suffixText);
  return { oldSegs, newSegs };
}

export function computeLineDiff(oldText, newText, { maxMatrixLines = 360 } = {}) {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  if (!a.length && !b.length) {
    return { rows: [], sideRows: [], hasDiff: false, addedLines: 0, removedLines: 0, truncated: false };
  }

  let p = 0;
  const minLen = Math.min(a.length, b.length);
  while (p < minLen && a[p] === b[p]) p += 1;
  let s = 0;
  while (s < minLen - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s += 1;

  const midA = a.slice(p, a.length - s);
  const midB = b.slice(p, b.length - s);

  const rawOps = [];
  for (let k = 0; k < p; k += 1) rawOps.push({ type: 'eq', oldIdx: k, newIdx: k, text: a[k] });

  let truncated = false;
  if (!midA.length && !midB.length) {
    // identical
  } else if (!midA.length) {
    for (let j = 0; j < midB.length; j += 1) rawOps.push({ type: 'add', oldIdx: null, newIdx: p + j, text: midB[j] });
  } else if (!midB.length) {
    for (let i = 0; i < midA.length; i += 1) rawOps.push({ type: 'del', oldIdx: p + i, newIdx: null, text: midA[i] });
  } else if (midA.length > maxMatrixLines || midB.length > maxMatrixLines) {
    // Safe fallback for very large changed regions so mobile browsers never freeze.
    truncated = true;
    const maxPair = Math.min(midA.length, midB.length);
    for (let i = 0; i < maxPair; i += 1) {
      if (midA[i] === midB[i]) {
        rawOps.push({ type: 'eq', oldIdx: p + i, newIdx: p + i, text: midA[i] });
      } else {
        rawOps.push({ type: 'del', oldIdx: p + i, newIdx: null, text: midA[i] });
        rawOps.push({ type: 'add', oldIdx: null, newIdx: p + i, text: midB[i] });
      }
    }
    for (let i = maxPair; i < midA.length; i += 1) rawOps.push({ type: 'del', oldIdx: p + i, newIdx: null, text: midA[i] });
    for (let j = maxPair; j < midB.length; j += 1) rawOps.push({ type: 'add', oldIdx: null, newIdx: p + j, text: midB[j] });
  } else {
    const m = midA.length;
    const n = midB.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < m || j < n) {
      if (i < m && j < n && midA[i] === midB[j]) {
        rawOps.push({ type: 'eq', oldIdx: p + i, newIdx: p + j, text: midA[i] });
        i += 1;
        j += 1;
      } else if (i < m && (j === n || dp[i + 1][j] >= dp[i][j + 1])) {
        rawOps.push({ type: 'del', oldIdx: p + i, newIdx: null, text: midA[i] });
        i += 1;
      } else {
        rawOps.push({ type: 'add', oldIdx: null, newIdx: p + j, text: midB[j] });
        j += 1;
      }
    }
  }

  for (let k = 0; k < s; k += 1) {
    const ai = a.length - s + k;
    const bi = b.length - s + k;
    rawOps.push({ type: 'eq', oldIdx: ai, newIdx: bi, text: a[ai] });
  }

  const rows = [];
  const sideRows = [];
  let addedLines = 0;
  let removedLines = 0;
  let idx = 0;
  while (idx < rawOps.length) {
    const op = rawOps[idx];
    if (op.type === 'eq') {
      const noOld = op.oldIdx + 1;
      const noNew = op.newIdx + 1;
      rows.push({ type: 'eq', oldNo: noOld, newNo: noNew, text: op.text, segs: null });
      sideRows.push({
        type: 'eq',
        left: { no: noOld, text: op.text, type: 'eq', segs: null },
        right: { no: noNew, text: op.text, type: 'eq', segs: null },
      });
      idx += 1;
      continue;
    }

    const dels = [];
    const adds = [];
    while (idx < rawOps.length && rawOps[idx].type === 'del') { dels.push(rawOps[idx]); idx += 1; }
    while (idx < rawOps.length && rawOps[idx].type === 'add') { adds.push(rawOps[idx]); idx += 1; }
    removedLines += dels.length;
    addedLines += adds.length;

    const pairLen = Math.max(dels.length, adds.length);
    const pairedInline = [];
    for (let k = 0; k < pairLen; k += 1) {
      const d = dels[k] || null;
      const ad = adds[k] || null;
      let oldSegs = null;
      let newSegs = null;
      if (d && ad) {
        const inline = computeInlineDiff(d.text, ad.text);
        oldSegs = inline.oldSegs;
        newSegs = inline.newSegs;
      }
      pairedInline.push({ d, ad, oldSegs, newSegs });
      sideRows.push({
        type: d && ad ? 'mod' : (d ? 'del' : 'add'),
        left: d ? { no: d.oldIdx + 1, text: d.text, type: 'del', segs: oldSegs } : null,
        right: ad ? { no: ad.newIdx + 1, text: ad.text, type: 'add', segs: newSegs } : null,
      });
    }
    for (const pair of pairedInline) {
      if (pair.d) rows.push({ type: 'del', oldNo: pair.d.oldIdx + 1, newNo: null, text: pair.d.text, segs: pair.oldSegs });
    }
    for (const pair of pairedInline) {
      if (pair.ad) rows.push({ type: 'add', oldNo: null, newNo: pair.ad.newIdx + 1, text: pair.ad.text, segs: pair.newSegs });
    }
  }

  return {
    rows,
    sideRows,
    hasDiff: addedLines > 0 || removedLines > 0,
    addedLines,
    removedLines,
    truncated,
  };
}

function summarizeCounts(items) {
  const counts = { all: items.length, changed: 0, diff: 0, carried: 0, added: 0, removed: 0 };
  for (const it of items) {
    if (it.status === 'diff') counts.diff += 1;
    else if (it.status === 'carried') counts.carried += 1;
    else if (it.status === 'added') counts.added += 1;
    else if (it.status === 'removed') counts.removed += 1;
  }
  counts.changed = counts.diff + counts.added + counts.removed;
  return counts;
}

export function buildPresetVersionDiffModel(sourcePreset, targetPreset, snapshot = null, customOverrides = null, {
  oldLabel = '',
  newLabel = '',
  title = '',
} = {}) {
  const srcName = oldLabel || snapshot?.preset?.name || sourcePreset?.name || '旧预设';
  const dstName = newLabel || targetPreset?.name || '新预设';
  const srcPrompts = Array.isArray(sourcePreset?.prompts) ? sourcePreset.prompts : [];
  const dstPrompts = Array.isArray(targetPreset?.prompts) ? targetPreset.prompts : [];
  const snapPrompts = snapshot?.preset?.prompts || {};
  const snapPromptNames = snapshot?.preset?.promptNames || {};
  const overrides = customOverrides && typeof customOverrides === 'object' ? customOverrides : {};

  const srcById = new Map(srcPrompts.map(p => [String(p.id), p]));
  const srcByName = new Map();
  for (const p of srcPrompts) {
    const k = normTextKey(p.name);
    if (k && !srcByName.has(k)) srcByName.set(k, p);
  }
  // Include snapshot-only keys if old preset is missing or incomplete
  for (const pid of Object.keys(snapPrompts)) {
    const sid = String(pid);
    if (!srcById.has(sid)) {
      const pseudo = {
        id: sid,
        name: snapPromptNames[sid] || sid,
        role: 'system',
        content: '',
        enabled: !!snapPrompts[sid],
        _snapshotOnly: true,
      };
      srcById.set(sid, pseudo);
      const k = normTextKey(pseudo.name);
      if (k && !srcByName.has(k)) srcByName.set(k, pseudo);
    }
  }

  const usedSrcIds = new Set();
  const matchedItems = [];
  const addedItems = [];
  const removedItems = [];

  for (const tp of dstPrompts) {
    const tid = String(tp.id);
    const tName = String(tp.name || tid);
    const tRole = String(tp.role || 'system');
    const tContent = String(tp.content ?? '');
    const tDefaultOn = !!tp.enabled;

    let sp = srcById.get(tid) || null;
    if (!sp) {
      const candidate = srcByName.get(normTextKey(tp.name));
      if (candidate && !usedSrcIds.has(String(candidate.id))) sp = candidate;
    }

    if (sp) {
      const sid = String(sp.id);
      usedSrcIds.add(sid);
      const oldOn = Object.prototype.hasOwnProperty.call(snapPrompts, sid)
        ? !!snapPrompts[sid]
        : !!sp.enabled;
      const newOn = Object.prototype.hasOwnProperty.call(overrides, tid)
        ? !!overrides[tid]
        : oldOn;
      const oldContent = sp._snapshotOnly ? tContent : String(sp.content ?? '');
      const oldRole = sp._snapshotOnly ? tRole : String(sp.role || 'system');
      const metaChanges = [];
      if (String(sp.name || sid) !== tName) metaChanges.push(`名称：${sp.name || sid} → ${tName}`);
      if (oldRole !== tRole) metaChanges.push(`角色：${oldRole} → ${tRole}`);
      if (oldOn !== newOn) metaChanges.push(`开关：${oldOn ? '开' : '关'} → ${newOn ? '开' : '关'}`);
      else if (oldOn !== tDefaultOn) metaChanges.push(`继承开关：${oldOn ? '已开' : '已关'}（新版默认 ${tDefaultOn ? '已开' : '已关'}）`);
      const textChanged = !sp._snapshotOnly && oldContent !== tContent;
      const hasRealDiff = textChanged || metaChanges.some(m => !m.startsWith('继承开关：'));
      matchedItems.push({
        id: `pr:${tid}`,
        name: tName,
        groupId: 'matched',
        status: hasRealDiff ? 'diff' : 'carried',
        statusLabel: hasRealDiff ? '有差异' : '已继承',
        marker: !!(sp.marker || tp.marker),
        badges: [
          ...(hasRealDiff ? [{ label: '有差异', tone: 'warn' }] : [{ label: '已继承', tone: 'muted' }]),
          ...(oldOn !== tDefaultOn ? [{ label: `新版默认${tDefaultOn ? '开' : '关'}`, tone: 'accent' }] : []),
        ],
        metaChanges,
        oldText: oldContent,
        newText: tContent,
        oldSide: {
          label: srcName,
          enabled: oldOn,
          meta: [oldRole.toUpperCase(), sid !== tid ? `原ID: ${sid}` : ''].filter(Boolean).join(' · '),
        },
        newSide: {
          label: dstName,
          enabled: newOn,
          meta: [tRole.toUpperCase(), oldOn !== tDefaultOn ? `默认${tDefaultOn ? '已开' : '已关'}` : ''].filter(Boolean).join(' · '),
        },
      });
    } else {
      const newOn = Object.prototype.hasOwnProperty.call(overrides, tid) ? !!overrides[tid] : tDefaultOn;
      addedItems.push({
        id: `pr-add:${tid}`,
        name: tName,
        groupId: 'added',
        status: 'added',
        statusLabel: '新版新增',
        marker: !!tp.marker,
        badges: [{ label: '新版新增', tone: 'ok' }],
        metaChanges: [`默认状态：${newOn ? '已开' : '已关'}`, `角色：${tRole.toUpperCase()}`],
        oldText: '',
        newText: tContent,
        oldSide: null,
        newSide: {
          label: dstName,
          enabled: newOn,
          meta: tRole.toUpperCase(),
        },
      });
    }
  }

  for (const [sid, sp] of srcById.entries()) {
    if (usedSrcIds.has(sid)) continue;
    const oldOn = Object.prototype.hasOwnProperty.call(snapPrompts, sid) ? !!snapPrompts[sid] : !!sp.enabled;
    const sName = String(sp.name || sid);
    const sRole = String(sp.role || 'system');
    removedItems.push({
      id: `pr-rem:${sid}`,
      name: sName,
      groupId: 'removed',
      status: 'removed',
      statusLabel: '旧版移除',
      marker: !!sp.marker,
      badges: [{ label: '旧版移除', tone: 'danger' }],
      metaChanges: [`原状态：${oldOn ? '已开' : '已关'}`],
      oldText: String(sp.content ?? ''),
      newText: '',
      oldSide: {
        label: srcName,
        enabled: oldOn,
        meta: sRole.toUpperCase(),
      },
      newSide: null,
    });
  }

  const items = [...matchedItems, ...addedItems, ...removedItems];
  const groups = [
    { id: 'matched', label: '已继承 / 有差异', items: matchedItems },
    { id: 'removed', label: '仅旧版（移除）', items: removedItems },
    { id: 'added', label: '仅新版（新增）', items: addedItems },
  ].filter(g => g.items.length > 0);

  return {
    mode: 'preset',
    title: title || `${srcName} → ${dstName}`,
    subtitle: snapshot?.name ? `方案：${snapshot.name}` : '预设条目对比',
    oldLabel: srcName,
    newLabel: dstName,
    items,
    counts: summarizeCounts(items),
    groups,
  };
}

function normalizeBookEntries(bookObj) {
  if (!bookObj) return [];
  const raw = bookObj.entries;
  const list = Array.isArray(raw)
    ? raw
    : (raw && typeof raw === 'object' ? Object.values(raw) : []);
  return list.filter(e => e && typeof e === 'object').map((e, i) => {
    const uid = String(e.uid ?? e.id ?? i);
    const keys = Array.isArray(e.key)
      ? e.key.map(String).filter(Boolean)
      : (Array.isArray(e.keys) ? e.keys.map(String).filter(Boolean) : []);
    const comment = String(e.comment ?? e.name ?? '').trim();
    const name = comment || (keys.length ? keys.join(', ') : `条目 #${uid}`);
    const constant = e.constant === true || e.strategyType === 'constant';
    const vectorized = e.vectorized === true || e.strategyType === 'vectorized';
    const strategyLabel = vectorized ? '向量' : (constant ? '常驻' : '按词触发');
    const enabled = e.enabled !== undefined ? !!e.enabled : !e.disable;
    return {
      uid,
      name,
      comment,
      keys,
      strategyLabel,
      enabled,
      content: String(e.content ?? ''),
    };
  });
}

function normalizeExtList(list, kind) {
  if (!Array.isArray(list)) return [];
  return list.filter(x => x && typeof x === 'object').map((x, i) => {
    const id = String(x.id ?? x.uid ?? `${kind}-${i}`);
    const name = String(x.scriptName || x.script_name || x.name || `${kind === 'regex' ? '正则' : '脚本'} #${i + 1}`);
    const enabled = x.enabled !== undefined ? !!x.enabled : !x.disabled;
    const text = kind === 'regex'
      ? `【查找正则】\n${String(x.findRegex ?? x.find_regex ?? '')}\n\n【替换为】\n${String(x.replaceString ?? x.replace_string ?? '')}`
      : String(x.content ?? x.code ?? JSON.stringify(x, null, 2));
    return { id, name, enabled, content: text };
  });
}

export function buildCharacterVersionDiffModel(oldCard, newCard, {
  oldLabel = '',
  newLabel = '',
  oldBookData = null,
  newBookData = null,
  oldRegexes = null,
  newRegexes = null,
  oldScripts = null,
  newScripts = null,
  title = '',
} = {}) {
  const oName = oldLabel || oldCard?.name || '旧版本角色卡';
  const nName = newLabel || newCard?.name || '新版本角色卡';

  const greetingItems = [];
  const wbItems = [];
  const fieldItems = [];
  const extItems = [];

  // 1. 开场白与备用开场白 (first_mes + alternate_greetings)
  const oFirst = String(oldCard?.first_mes ?? oldCard?.firstMes ?? '');
  const nFirst = String(newCard?.first_mes ?? newCard?.firstMes ?? '');
  if (oFirst || nFirst) {
    const changed = oFirst !== nFirst;
    greetingItems.push({
      id: 'greet:0',
      name: '开场白（第 1 条）',
      groupId: 'greetings',
      status: !oFirst && nFirst ? 'added' : (oFirst && !nFirst ? 'removed' : (changed ? 'diff' : 'carried')),
      statusLabel: !oFirst && nFirst ? '新增开场白' : (oFirst && !nFirst ? '移除开场白' : (changed ? '正文有修改' : '一致')),
      badges: [{
        label: !oFirst && nFirst ? '新增开场白' : (oFirst && !nFirst ? '移除开场白' : (changed ? '正文有修改' : '一致')),
        tone: !oFirst && nFirst ? 'ok' : (oFirst && !nFirst ? 'danger' : (changed ? 'warn' : 'muted')),
      }],
      metaChanges: changed ? [`字数：${oFirst.length} → ${nFirst.length}`] : [],
      oldText: oFirst,
      newText: nFirst,
      oldSide: oFirst ? { label: oName, meta: `${oFirst.length} 字` } : null,
      newSide: nFirst ? { label: nName, meta: `${nFirst.length} 字` } : null,
    });
  }
  const oAlts = Array.isArray(oldCard?.alternate_greetings)
    ? oldCard.alternate_greetings.map(x => String(x ?? ''))
    : (Array.isArray(oldCard?.alternateGreetings) ? oldCard.alternateGreetings.map(x => String(x ?? '')) : []);
  const nAlts = Array.isArray(newCard?.alternate_greetings)
    ? newCard.alternate_greetings.map(x => String(x ?? ''))
    : (Array.isArray(newCard?.alternateGreetings) ? newCard.alternateGreetings.map(x => String(x ?? '')) : []);
  const maxAlt = Math.max(oAlts.length, nAlts.length);
  for (let i = 0; i < maxAlt; i += 1) {
    const hasO = i < oAlts.length;
    const hasN = i < nAlts.length;
    const ov = hasO ? oAlts[i] : '';
    const nv = hasN ? nAlts[i] : '';
    const changed = hasO && hasN && ov !== nv;
    const status = !hasO ? 'added' : (!hasN ? 'removed' : (changed ? 'diff' : 'carried'));
    const statusLabel = !hasO ? '新增开场白' : (!hasN ? '移除开场白' : (changed ? '正文有修改' : '一致'));
    greetingItems.push({
      id: `greet:alt:${i + 1}`,
      name: `备用开场白 #${i + 1}`,
      groupId: 'greetings',
      status,
      statusLabel,
      badges: [{ label: statusLabel, tone: status === 'added' ? 'ok' : (status === 'removed' ? 'danger' : (status === 'diff' ? 'warn' : 'muted')) }],
      metaChanges: changed ? [`字数：${ov.length} → ${nv.length}`] : [],
      oldText: ov,
      newText: nv,
      oldSide: hasO ? { label: oName, meta: `${ov.length} 字` } : null,
      newSide: hasN ? { label: nName, meta: `${nv.length} 字` } : null,
    });
  }

  // 2. 卡内世界书 / 主绑世界书
  const oBook = oldBookData || oldCard?.character_book || null;
  const nBook = newBookData || newCard?.character_book || null;
  const oEntries = normalizeBookEntries(oBook);
  const nEntries = normalizeBookEntries(nBook);
  const oByTitle = new Map();
  const oByUid = new Map();
  for (const e of oEntries) {
    oByUid.set(e.uid, e);
    const tk = normTextKey(e.name);
    if (tk && !oByTitle.has(tk)) oByTitle.set(tk, e);
  }
  const usedOldWb = new Set();
  for (const ne of nEntries) {
    let oe = oByTitle.get(normTextKey(ne.name)) || null;
    if (!oe) {
      const byId = oByUid.get(ne.uid);
      if (byId && !usedOldWb.has(byId.uid)) oe = byId;
    }
    if (oe) {
      usedOldWb.add(oe.uid);
      const metaChanges = [];
      if (oe.strategyLabel !== ne.strategyLabel) metaChanges.push(`触发：${oe.strategyLabel} → ${ne.strategyLabel}`);
      const oKeys = oe.keys.join(', ');
      const nKeys = ne.keys.join(', ');
      if (oKeys !== nKeys) metaChanges.push(`触发词：${oKeys || '无'} → ${nKeys || '无'}`);
      if (oe.enabled !== ne.enabled) metaChanges.push(`默认开关：${oe.enabled ? '开' : '关'} → ${ne.enabled ? '开' : '关'}`);
      const contentChanged = oe.content !== ne.content;
      const hasDiff = contentChanged || metaChanges.length > 0;
      wbItems.push({
        id: `wb:${ne.uid}:${normTextKey(ne.name)}`,
        name: ne.name,
        groupId: 'worldbook',
        status: hasDiff ? 'diff' : 'carried',
        statusLabel: hasDiff ? '有差异' : '一致',
        badges: [
          { label: hasDiff ? '有差异' : '一致', tone: hasDiff ? 'warn' : 'muted' },
          { label: ne.strategyLabel, tone: 'accent' },
        ],
        metaChanges,
        oldText: oe.content,
        newText: ne.content,
        oldSide: { label: oName, enabled: oe.enabled, meta: `${oe.strategyLabel}${oKeys ? ` · 词: ${oKeys}` : ''}` },
        newSide: { label: nName, enabled: ne.enabled, meta: `${ne.strategyLabel}${nKeys ? ` · 词: ${nKeys}` : ''}` },
      });
    } else {
      const nKeys = ne.keys.join(', ');
      wbItems.push({
        id: `wb-add:${ne.uid}:${normTextKey(ne.name)}`,
        name: ne.name,
        groupId: 'worldbook',
        status: 'added',
        statusLabel: '新版新增',
        badges: [{ label: '新版新增', tone: 'ok' }, { label: ne.strategyLabel, tone: 'accent' }],
        metaChanges: [ne.strategyLabel, nKeys ? `触发词：${nKeys}` : '无触发词'],
        oldText: '',
        newText: ne.content,
        oldSide: null,
        newSide: { label: nName, enabled: ne.enabled, meta: `${ne.strategyLabel}${nKeys ? ` · 词: ${nKeys}` : ''}` },
      });
    }
  }
  for (const oe of oEntries) {
    if (usedOldWb.has(oe.uid)) continue;
    const oKeys = oe.keys.join(', ');
    wbItems.push({
      id: `wb-rem:${oe.uid}:${normTextKey(oe.name)}`,
      name: oe.name,
      groupId: 'worldbook',
      status: 'removed',
      statusLabel: '旧版移除',
      badges: [{ label: '旧版移除', tone: 'danger' }, { label: oe.strategyLabel, tone: 'muted' }],
      metaChanges: [oe.strategyLabel, oKeys ? `原触发词：${oKeys}` : '无触发词'],
      oldText: oe.content,
      newText: '',
      oldSide: { label: oName, enabled: oe.enabled, meta: `${oe.strategyLabel}${oKeys ? ` · 词: ${oKeys}` : ''}` },
      newSide: null,
    });
  }

  // 3. 角色正文与基础字段
  const fieldDefs = [
    ['description', '角色描述', ['description']],
    ['personality', '性格', ['personality']],
    ['scenario', '场景', ['scenario']],
    ['mes_example', '对话示例', ['mes_example']],
    ['system_prompt', '系统提示词', ['system_prompt']],
    ['post_history_instructions', '深度覆盖 / 历史后指令', ['post_history_instructions']],
    ['creator_notes', '作者注释', ['creator_notes', 'creatorNotes', 'creatorcomment']],
    ['character_version', '角色版本', ['character_version', 'characterVersion']],
  ];
  const pickField = (card, keys) => {
    for (const k of keys) {
      if (card && card[k] !== undefined && card[k] !== null) return String(card[k]);
    }
    return '';
  };
  for (const [id, label, keys] of fieldDefs) {
    const ov = pickField(oldCard, keys);
    const nv = pickField(newCard, keys);
    if (!ov && !nv) continue;
    const changed = ov !== nv;
    const status = !ov ? 'added' : (!nv ? 'removed' : (changed ? 'diff' : 'carried'));
    const statusLabel = !ov ? '新版新增' : (!nv ? '旧版移除' : (changed ? '有差异' : '一致'));
    fieldItems.push({
      id: `field:${id}`,
      name: `${label}（${id}）`,
      groupId: 'fields',
      status,
      statusLabel,
      badges: [{ label: statusLabel, tone: status === 'added' ? 'ok' : (status === 'removed' ? 'danger' : (status === 'diff' ? 'warn' : 'muted')) }],
      metaChanges: changed ? [`字数：${ov.length} → ${nv.length}`] : [],
      oldText: ov,
      newText: nv,
      oldSide: ov ? { label: oName, meta: `${ov.length} 字` } : null,
      newSide: nv ? { label: nName, meta: `${nv.length} 字` } : null,
    });
  }

  // 4. 卡内自带正则 / 脚本 (auto-hide when neither card has any)
  const diffExtGroup = (oArr, nArr, kind, prefixLabel) => {
    const oList = normalizeExtList(oArr, kind);
    const nList = normalizeExtList(nArr, kind);
    if (!oList.length && !nList.length) return;
    const oMap = new Map(oList.map(x => [x.id, x]));
    const oByName = new Map(oList.map(x => [normTextKey(x.name), x]));
    const used = new Set();
    for (const ne of nList) {
      let oe = oMap.get(ne.id) || oByName.get(normTextKey(ne.name)) || null;
      if (oe && used.has(oe.id)) oe = null;
      if (oe) {
        used.add(oe.id);
        const metaChanges = [];
        if (oe.name !== ne.name) metaChanges.push(`名称：${oe.name} → ${ne.name}`);
        if (oe.enabled !== ne.enabled) metaChanges.push(`开关：${oe.enabled ? '开' : '关'} → ${ne.enabled ? '开' : '关'}`);
        const hasDiff = oe.content !== ne.content || metaChanges.length > 0;
        extItems.push({
          id: `ext:${kind}:${ne.id}`,
          name: `${prefixLabel} · ${ne.name}`,
          groupId: 'extensions',
          status: hasDiff ? 'diff' : 'carried',
          statusLabel: hasDiff ? '有差异' : '一致',
          badges: [{ label: hasDiff ? '有差异' : '一致', tone: hasDiff ? 'warn' : 'muted' }],
          metaChanges,
          oldText: oe.content,
          newText: ne.content,
          oldSide: { label: oName, enabled: oe.enabled, meta: prefixLabel },
          newSide: { label: nName, enabled: ne.enabled, meta: prefixLabel },
        });
      } else {
        extItems.push({
          id: `ext-add:${kind}:${ne.id}`,
          name: `${prefixLabel} · ${ne.name}`,
          groupId: 'extensions',
          status: 'added',
          statusLabel: '新版新增',
          badges: [{ label: '新版新增', tone: 'ok' }],
          metaChanges: [`默认状态：${ne.enabled ? '已开' : '已关'}`],
          oldText: '',
          newText: ne.content,
          oldSide: null,
          newSide: { label: nName, enabled: ne.enabled, meta: prefixLabel },
        });
      }
    }
    for (const oe of oList) {
      if (used.has(oe.id)) continue;
      extItems.push({
        id: `ext-rem:${kind}:${oe.id}`,
        name: `${prefixLabel} · ${oe.name}`,
        groupId: 'extensions',
        status: 'removed',
        statusLabel: '旧版移除',
        badges: [{ label: '旧版移除', tone: 'danger' }],
        metaChanges: [],
        oldText: oe.content,
        newText: '',
        oldSide: { label: oName, enabled: oe.enabled, meta: prefixLabel },
        newSide: null,
      });
    }
  };
  diffExtGroup(oldRegexes ?? oldCard?.regex_scripts, newRegexes ?? newCard?.regex_scripts, 'regex', '正则');
  diffExtGroup(oldScripts ?? oldCard?.helper_scripts, newScripts ?? newCard?.helper_scripts, 'script', '脚本');

  const groups = [
    { id: 'greetings', label: '开场白与备用开场白', items: greetingItems },
    { id: 'worldbook', label: '卡内世界书 / 主绑世界书', items: wbItems },
    { id: 'fields', label: '角色正文与基础字段', items: fieldItems },
    { id: 'extensions', label: '卡内自带正则 / 脚本', items: extItems },
  ].filter(g => g.items.length > 0);

  const items = [...greetingItems, ...wbItems, ...fieldItems, ...extItems];
  return {
    mode: 'character',
    title: title || `${oName} → ${nName}`,
    subtitle: '角色卡完整对比',
    oldLabel: oName,
    newLabel: nName,
    items,
    counts: summarizeCounts(items),
    groups,
  };
}
