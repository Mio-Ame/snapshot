// Canvas avatar cropper for 时匣 · Chrono.
// Pure coordinate/clamping helpers are host- & DOM-free for Node ESM unit testing.

export const CROP_ASPECTS = Object.freeze({
  '1:1': Object.freeze({ ratio: 1, outW: 512, outH: 512, label: '1:1 头像' }),
  '2:3': Object.freeze({ ratio: 2 / 3, outW: 400, outH: 600, label: '2:3 头像' }),
});

export function getCoverScale(imgW, imgH, boxW, boxH) {
  const iw = Math.max(1, Number(imgW) || 1);
  const ih = Math.max(1, Number(imgH) || 1);
  const bw = Math.max(1, Number(boxW) || 1);
  const bh = Math.max(1, Number(boxH) || 1);
  return Math.max(bw / iw, bh / ih);
}

export function clampCropState(state, imgW, imgH, boxW, boxH) {
  const iw = Math.max(1, Number(imgW) || 1);
  const ih = Math.max(1, Number(imgH) || 1);
  const bw = Math.max(1, Number(boxW) || 1);
  const bh = Math.max(1, Number(boxH) || 1);
  const zoom = Math.min(4, Math.max(1, Number(state?.zoom) || 1));
  const scale = getCoverScale(iw, ih, bw, bh) * zoom;
  const maxX = Math.max(0, (iw * scale - bw) / 2);
  const maxY = Math.max(0, (ih * scale - bh) / 2);
  const rawX = Number(state?.offsetX) || 0;
  const rawY = Number(state?.offsetY) || 0;
  const offsetX = Math.min(maxX, Math.max(-maxX, rawX)) || 0;
  const offsetY = Math.min(maxY, Math.max(-maxY, rawY)) || 0;
  return { zoom, offsetX, offsetY };
}

export function computeCropSourceRect(state, imgW, imgH, boxW, boxH) {
  const iw = Math.max(1, Number(imgW) || 1);
  const ih = Math.max(1, Number(imgH) || 1);
  const bw = Math.max(1, Number(boxW) || 1);
  const bh = Math.max(1, Number(boxH) || 1);
  const clamped = clampCropState(state, iw, ih, bw, bh);
  const scale = getCoverScale(iw, ih, bw, bh) * clamped.zoom;
  const sw = Math.min(iw, bw / scale);
  const sh = Math.min(ih, bh / scale);
  const centerX = iw / 2 - clamped.offsetX / scale;
  const centerY = ih / 2 - clamped.offsetY / scale;
  const sx = Math.min(Math.max(0, centerX - sw / 2), Math.max(0, iw - sw));
  const sy = Math.min(Math.max(0, centerY - sh / 2), Math.max(0, ih - sh));
  return {
    sx: Math.round(sx * 100) / 100,
    sy: Math.round(sy * 100) / 100,
    sw: Math.round(sw * 100) / 100,
    sh: Math.round(sh * 100) / 100,
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法读取图片'));
    img.src = src;
  });
}

function canvasToBlob(canvas, type = 'image/webp', quality = 0.92) {
  return new Promise(resolve => {
    if (type === 'image/png') {
      canvas.toBlob(png => resolve(png), 'image/png');
      return;
    }
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else canvas.toBlob(png => resolve(png), 'image/png');
    }, type, quality);
  });
}

export async function openAvatarCropper(shell, fileOrBlob, {
  aspect = '1:1',
  allowAspectSwitch = true,
  format = 'image/webp',
  title = '裁剪头像',
  signal,
} = {}) {
  if (!fileOrBlob || !shell?.elDrawer) return null;
  let objectUrl = '';
  let img = null;
  try {
    objectUrl = URL.createObjectURL(fileOrBlob);
    img = await loadImage(objectUrl);
  } catch (err) {
    if (objectUrl) try { URL.revokeObjectURL(objectUrl); } catch (_) {}
    throw err;
  }

  return new Promise(resolve => {
    const ac = new AbortController();
    const linkedAbort = () => finish(null);
    if (signal) {
      if (signal.aborted) {
        if (objectUrl) try { URL.revokeObjectURL(objectUrl); } catch (_) {}
        resolve(null);
        return;
      }
      signal.addEventListener('abort', linkedAbort, { once: true });
    }

    let curAspect = CROP_ASPECTS[aspect] ? aspect : '1:1';
    let state = { zoom: 1, offsetX: 0, offsetY: 0 };
    let dragging = null;
    let settled = false;

    const overlay = document.createElement('div');
    overlay.className = 'snap-cropper-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="snap-cropper-sheet">
        <div class="snap-selector-head">
          <div class="snap-sub-title">${title}</div>
          ${allowAspectSwitch ? `
            <div class="snap-seg snap-cropper-aspect">
              <button type="button" data-crop-aspect="1:1" class="${curAspect === '1:1' ? 'active' : ''}">1:1</button>
              <button type="button" data-crop-aspect="2:3" class="${curAspect === '2:3' ? 'active' : ''}">2:3</button>
            </div>
          ` : ''}
        </div>
        <div class="snap-cropper-stage">
          <div class="snap-cropper-frame" id="snap-crop-frame">
            <canvas id="snap-crop-canvas"></canvas>
          </div>
        </div>
        <div class="snap-cropper-controls">
          <div class="snap-slider-row">
            <div class="snap-slider-head"><span>缩放</span><strong id="snap-crop-zoom-val">100%</strong></div>
            <input type="range" id="snap-crop-zoom" min="1" max="3" step="0.02" value="1" />
          </div>
          <div class="snap-row" style="justify-content:flex-end;">
            <button type="button" class="snap-btn" id="snap-crop-cancel">取消</button>
            <button type="button" class="snap-btn primary" id="snap-crop-confirm">确定裁剪</button>
          </div>
        </div>
      </div>
    `;
    shell.elDrawer.appendChild(overlay);
    shell.elDrawer.classList?.add('has-cropper');

    const frame = overlay.querySelector('#snap-crop-frame');
    const canvas = overlay.querySelector('#snap-crop-canvas');
    const zoomInput = overlay.querySelector('#snap-crop-zoom');
    const zoomVal = overlay.querySelector('#snap-crop-zoom-val');

    function getBoxSize() {
      const spec = CROP_ASPECTS[curAspect];
      const boxH = spec.ratio < 1 ? 264 : 236;
      const boxW = Math.round(boxH * spec.ratio);
      return { boxW, boxH };
    }

    function draw() {
      const { boxW, boxH } = getBoxSize();
      const dpr = Math.min(2, Number(window.devicePixelRatio) || 1);
      frame.style.width = `${boxW}px`;
      frame.style.height = `${boxH}px`;
      canvas.width = Math.round(boxW * dpr);
      canvas.height = Math.round(boxH * dpr);
      canvas.style.width = `${boxW}px`;
      canvas.style.height = `${boxH}px`;

      state = clampCropState(state, img.naturalWidth, img.naturalHeight, boxW, boxH);
      zoomInput.value = String(state.zoom);
      zoomVal.textContent = `${Math.round(state.zoom * 100)}%`;

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, boxW, boxH);
      const rect = computeCropSourceRect(state, img.naturalWidth, img.naturalHeight, boxW, boxH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, boxW, boxH);
    }

    function finish(result) {
      if (settled) return;
      settled = true;
      ac.abort();
      if (signal) signal.removeEventListener('abort', linkedAbort);
      overlay.remove();
      shell.elDrawer.classList?.remove('has-cropper');
      if (objectUrl) try { URL.revokeObjectURL(objectUrl); } catch (_) {}
      resolve(result);
    }

    canvas.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      dragging = { id: ev.pointerId, startX: ev.clientX, startY: ev.clientY, baseX: state.offsetX, baseY: state.offsetY };
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
    }, { signal: ac.signal });

    canvas.addEventListener('pointermove', ev => {
      if (!dragging || dragging.id !== ev.pointerId) return;
      state.offsetX = dragging.baseX + (ev.clientX - dragging.startX);
      state.offsetY = dragging.baseY + (ev.clientY - dragging.startY);
      draw();
    }, { signal: ac.signal });

    const stopDrag = ev => {
      if (dragging && ev.pointerId === dragging.id) {
        try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
        dragging = null;
      }
    };
    canvas.addEventListener('pointerup', stopDrag, { signal: ac.signal });
    canvas.addEventListener('pointercancel', stopDrag, { signal: ac.signal });

    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      const delta = ev.deltaY < 0 ? 0.08 : -0.08;
      state.zoom = Math.min(3, Math.max(1, state.zoom + delta));
      draw();
    }, { passive: false, signal: ac.signal });

    zoomInput.addEventListener('input', () => {
      state.zoom = Number(zoomInput.value) || 1;
      draw();
    }, { signal: ac.signal });

    overlay.addEventListener('click', async ev => {
      const aspBtn = ev.target.closest('[data-crop-aspect]');
      if (aspBtn) {
        curAspect = CROP_ASPECTS[aspBtn.dataset.cropAspect] ? aspBtn.dataset.cropAspect : '1:1';
        overlay.querySelectorAll('[data-crop-aspect]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.cropAspect === curAspect);
        });
        state = { zoom: 1, offsetX: 0, offsetY: 0 };
        draw();
        return;
      }
      if (ev.target.closest('#snap-crop-cancel') || ev.target === overlay) {
        finish(null);
        return;
      }
      if (ev.target.closest('#snap-crop-confirm')) {
        const spec = CROP_ASPECTS[curAspect];
        const { boxW, boxH } = getBoxSize();
        const rect = computeCropSourceRect(state, img.naturalWidth, img.naturalHeight, boxW, boxH);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = spec.outW;
        outCanvas.height = spec.outH;
        const outCtx = outCanvas.getContext('2d');
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = 'high';
        outCtx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, spec.outW, spec.outH);
        const blob = await canvasToBlob(outCanvas, format, 0.92);
        finish(blob);
      }
    }, { signal: ac.signal });

    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        finish(null);
      }
    }, { capture: true, signal: ac.signal });

    draw();
  });
}
