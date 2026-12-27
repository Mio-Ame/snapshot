export function createSubpageBackHandler(shell, { render, isPersonaEditorDirty, getPersonaEditorChangedFields }) {
  let guardedPage;

  function isSubpageDirty(page) {
    if (page.type === 'editPersona') return isPersonaEditorDirty(page);
    if (page.type === 'createPersona') {
      return !!(page.name || page.description || page.newTagDraft || page.tags?.length
        || page.previewAvatarUrl || page.pendingAvatarFile || page.switchAfterCreate);
    }
    return ['viewSnapshot', 'editSnapshotMeta', 'saveSnapshot'].includes(page.type) && !!page.dirty;
  }

  return function requestSubpageBack() {
    const page = shell.getSubpage();
    if (!page) return;
    if (page.type === 'viewSnapshot' && page.subTab !== 'overview'
      && (page.subTab === 'charver' || page.subTab === 'persona' || page._tabBack === 'overview')) {
      page.subTab = 'overview';
      page._tabBack = '';
      render();
      shell.elSubBody.scrollTop = 0;
      return;
    }

    const key = 'sub-back-dirty';
    if (isSubpageDirty(page) && (guardedPage !== page || !shell.isConfirmArmed(key))) {
      guardedPage = page;
      shell.armConfirm(key, () => { guardedPage = undefined; }, 3500);
      const changedFields = page.type === 'editPersona' && typeof getPersonaEditorChangedFields === 'function'
        ? getPersonaEditorChangedFields(page)
        : [];
      const msg = changedFields.length
        ? `${changedFields.join('、')} 有未保存修改，再返回一次可放弃修改`
        : '有未保存修改，再返回一次可放弃修改';
      shell.toast(msg, 'warning');
      return;
    }
    shell.clearConfirm(key);
    guardedPage = undefined;
    const popped = shell.closeSubpage();
    if (popped?.type === 'globalBooksConfirm' || popped?.type === 'bindingsConfirm') popped.resolve?.(null);
  };
}
