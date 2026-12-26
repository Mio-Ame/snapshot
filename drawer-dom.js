export function downloadJsonFile(filename, content) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  try {
    document.body.appendChild(a);
    a.click();
  } finally {
    try { a.remove(); } finally { window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}

export async function copyTextSafe(text, toast) {
  try {
    await navigator.clipboard.writeText(String(text || ''));
    toast('已复制到剪贴板', 'success');
  } catch (_) {
    try {
      const ta = document.createElement('textarea');
      ta.value = String(text || '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('已复制到剪贴板', 'success');
    } catch (__) {
      toast('复制失败，请手动选中复制', 'error');
    }
  }
}

export const escAttr = val => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(val) : String(val);
