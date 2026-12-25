import { computeLineDiff, escapeHtml } from './core.js';
import { ICONS } from './drawer.js';

function subHeadHtml(title) {
  return `
    <button type="button" class="snap-icon-btn" id="snap-sub-back-btn" title="返回">${ICONS.back}</button>
    <div class="snap-sub-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
    <button type="button" class="snap-icon-btn" id="snap-sub-close-btn" title="关闭窗口" aria-label="关闭窗口">${ICONS.close}</button>
  `;
}

export function renderPersonaDiffSubpage(shell, state, page) {
  const persona = state.currentPersona;
  const versions = persona ? (state.store.personaVersions[persona.avatar_id] || []) : [];
  const choices = [{ id: '__live__', name: '当前实时正文', description: persona?.description || '' }, ...versions];
  const leftId = choices.some(item => item.id === page.leftId)
    ? page.leftId
    : (versions[0]?.id || '__live__');
  const rightId = choices.some(item => item.id === page.rightId) ? page.rightId : '__live__';
  page.leftId = leftId;
  page.rightId = rightId;
  const left = choices.find(item => item.id === leftId) || choices[0];
  const right = choices.find(item => item.id === rightId) || choices[0];
  const lines = computeLineDiff(left.description || '', right.description || '');

  shell.elSubHead.innerHTML = subHeadHtml(`User 版本对比 · ${persona?.name || '未选择 User'}`);
  shell.elSubBody.innerHTML = `
    <div class="snap-row">
      <select class="snap-select" id="snap-diff-left" style="flex:1;">
        ${choices.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === leftId ? 'selected' : ''}>旧: ${escapeHtml(item.name)}</option>`).join('')}
      </select>
      <select class="snap-select" id="snap-diff-right" style="flex:1;">
        ${choices.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === rightId ? 'selected' : ''}>新: ${escapeHtml(item.name)}</option>`).join('')}
      </select>
    </div>
    <div class="snap-diff-box">
      ${lines.length ? lines.map(line => {
        const prefix = line.type === 'del' ? '- ' : line.type === 'add' ? '+ ' : '  ';
        return `<div class="snap-diff-line ${line.type}">${escapeHtml(prefix + line.text)}</div>`;
      }).join('') : '<div class="snap-note" style="padding:8px;">两版正文完全一致</div>'}
    </div>
  `;
  shell.elSubFoot.innerHTML = '<button type="button" class="snap-btn soft" id="snap-sub-cancel-btn">完成</button>';
}

export function bindPersonaDiffSubpageEvents(shell, state, signal) {
  shell.elSubBody.addEventListener('change', event => {
    const page = shell.getSubpage();
    if (page?.type !== 'personaDiff') return;
    if (event.target.id === 'snap-diff-left') page.leftId = event.target.value;
    else if (event.target.id === 'snap-diff-right') page.rightId = event.target.value;
    else return;
    state.userDiff.leftId = page.leftId;
    state.userDiff.rightId = page.rightId;
    renderPersonaDiffSubpage(shell, state, page);
  }, { signal });
}
