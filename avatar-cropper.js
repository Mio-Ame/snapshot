import { finishCleanup } from './cleanup.js';
// Modern darkroom Canvas avatar cropper for 时匣 · Chrono.
// Supports single-pointer pan, two-finger pinch-to-zoom, double-tap toggle, and mouse wheel zoom.
// Pure coordinate/clamping/gesture helpers are host- & DOM-free for Node ESM unit testing.

export const CROP_ASPECTS = Object.freeze({
  '2:3': Object.freeze({ ratio: 2 / 3, outW: 400, outH: 600, label: '2:3' }),
  '1:1': Object.freeze({ ratio: 1, outW: 512, outH: 512, label: '1:1' }),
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
  const zoom = Math.min(3, Math.max(1, Number(state?.zoom) || 1));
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

export function computePinchZoom(baseZoom, startDist, curDist, min = 1, max = 3) {
  const base = Number(baseZoom) || 1;
  const s = Number(startDist) || 0;
  const c = Number(curDist) || 0;
  if (s <= 0 || c <= 0) return Math.min(max, Math.max(min, base));
  return Math.min(max, Math.max(min, base * (c / s)));
}

export function toggleDoubleTapZoom(currentZoom, fit = 1, zoomed = 1.8) {
  return (Number(currentZoom) || 1) > 1.25 ? fit : zoomed;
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

function traceRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function openAvatarCropper(shell, fileOrBlob, {
  aspect = '2:3',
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

    let curAspect = CROP_ASPECTS[aspect] ? aspect : '2:3';
    let state = { zoom: 1, offsetX: 0, offsetY: 0 };
    let settled = false;
    let isInteracting = false;
    let lastTap = null;
    const activePointers = new Map();
    let panBase = null;
    let pinchBase = null;
    let downInfo = null;

    const overlay = document.createElement('div');
    overlay.className = 'snap-cropper-overlay is-darkroom';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="snap-cropper-sheet">
        <div class="snap-selector-head snap-cropper-head">
          <div class="snap-sub-title">${String(title ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</div>
          ${allowAspectSwitch ? `
            <div class="snap-seg snap-cropper-aspect">
              <button type="button" data-crop-aspect="2:3" class="${curAspect === '2:3' ? 'active' : ''}">2:3</button>
              <button type="button" data-crop-aspect="1:1" class="${curAspect === '1:1' ? 'active' : ''}">1:1</button>
            </div>
          ` : ''}
        </div>
        <div class="snap-cropper-stage" id="snap-crop-stage">
          <canvas id="snap-crop-canvas"></canvas>
        </div>
        <div class="snap-cropper-controls">
          <div class="snap-cropper-slider-bar">
            <input type="range" id="snap-crop-zoom" min="1" max="3" step="0.01" value="1" aria-label="缩放比例" />
            <strong id="snap-crop-zoom-val">100%</strong>
            <button type="button" class="snap-cropper-reset" id="snap-crop-reset">重置</button>
          </div>
          <div class="snap-row" style="justify-content:flex-end;gap:8px;">
            <button type="button" class="snap-btn snap-cropper-cancel" id="snap-crop-cancel">取消</button>
            <button type="button" class="snap-btn primary" id="snap-crop-confirm">确定裁剪</button>
          </div>
        </div>
      </div>
    `;
    shell.elDrawer.appendChild(overlay);
    shell.elDrawer.classList?.add('has-cropper');

    const stage = overlay.querySelector('#snap-crop-stage');
    const canvas = overlay.querySelector('#snap-crop-canvas');
    const zoomInput = overlay.querySelector('#snap-crop-zoom');
    const zoomVal = overlay.querySelector('#snap-crop-zoom-val');

    function getStageAndBox() {
      const stageW = Math.max(240, Math.round(stage.clientWidth || 340));
      const stageH = Math.max(260, Math.round(stage.clientHeight || 360));
      const spec = CROP_ASPECTS[curAspect];
      const pad = 34;
      const availW = Math.max(120, stageW - pad * 2);
      const availH = Math.max(120, stageH - pad * 2);
      let boxW = availW;
      let boxH = Math.round(boxW / spec.ratio);
      if (boxH > availH) {
        boxH = availH;
        boxW = Math.round(boxH * spec.ratio);
      }
      const cropX = Math.round((stageW - boxW) / 2);
      const cropY = Math.round((stageH - boxH) / 2);
      return { stageW, stageH, boxW, boxH, cropX, cropY };
    }

    function draw() {
      const { stageW, stageH, boxW, boxH, cropX, cropY } = getStageAndBox();
      const dpr = Math.min(2, Number(window.devicePixelRatio) || 1);
      if (canvas.width !== Math.round(stageW * dpr) || canvas.height !== Math.round(stageH * dpr)) {
        canvas.width = Math.round(stageW * dpr);
        canvas.height = Math.round(stageH * dpr);
        canvas.style.width = `${stageW}px`;
        canvas.style.height = `${stageH}px`;
      }

      state = clampCropState(state, img.naturalWidth, img.naturalHeight, boxW, boxH);
      zoomInput.value = String(state.zoom);
      zoomVal.textContent = `${Math.round(state.zoom * 100)}%`;

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, stageW, stageH);

      // 1. Draw the full original image so edges outside the crop frame stay faintly visible.
      const scale = getCoverScale(img.naturalWidth, img.naturalHeight, boxW, boxH) * state.zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const cx = cropX + boxW / 2 + state.offsetX;
      const cy = cropY + boxH / 2 + state.offsetY;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);

      const isDarkTheme = !!(shell.root?.classList?.contains?.('is-dark') || shell.elDrawer?.closest?.('[data-theme="dark"]'));

      // 2. Theme-aware semi-transparent mask outside the crop cutout.
      ctx.save();
      ctx.fillStyle = isDarkTheme ? 'rgba(10, 12, 18, 0.56)' : 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.rect(0, 0, stageW, stageH);
      traceRoundedRect(ctx, cropX, cropY, boxW, boxH, 12);
      ctx.fill('evenodd');
      ctx.restore();

      // 3. Crisp 1.5px crop frame border.
      ctx.save();
      ctx.beginPath();
      traceRoundedRect(ctx, cropX + 0.5, cropY + 0.5, boxW - 1, boxH - 1, 12);
      ctx.strokeStyle = isDarkTheme ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // 4. Ultra-thin 3x3 grid while dragging or pinching.
      if (isInteracting) {
        ctx.save();
        ctx.beginPath();
        traceRoundedRect(ctx, cropX, cropY, boxW, boxH, 12);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for (let i = 1; i <= 2; i++) {
          const gx = Math.round(cropX + (boxW * i) / 3) + 0.5;
          const gy = Math.round(cropY + (boxH * i) / 3) + 0.5;
          ctx.moveTo(gx, cropY);
          ctx.lineTo(gx, cropY + boxH);
          ctx.moveTo(cropX, gy);
          ctx.lineTo(cropX + boxW, gy);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    let unregisterOverlay = () => {};
    function finish(result) {
      if (settled) return;
      settled = true;
      finishCleanup([
        () => unregisterOverlay(), () => ac.abort(),
        () => signal?.removeEventListener('abort', linkedAbort),
        () => overlay.remove(), () => shell.elDrawer.classList?.remove('has-cropper'),
        () => { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = ''; },
      ], () => resolve(result));
    }
    unregisterOverlay = shell?.registerOverlay?.(() => finish(null)) || (() => {});

    function getTwoPointerMetrics() {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      const [a, b] = pts;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      return {
        dist: Math.hypot(dx, dy),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    }

    canvas.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      isInteracting = true;

      if (activePointers.size === 1) {
        downInfo = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, time: Date.now(), moved: false };
        panBase = { x: ev.clientX, y: ev.clientY, offsetX: state.offsetX, offsetY: state.offsetY };
        pinchBase = null;
      } else if (activePointers.size === 2) {
        const m = getTwoPointerMetrics();
        if (m) {
          pinchBase = { dist: m.dist, midX: m.midX, midY: m.midY, zoom: state.zoom, offsetX: state.offsetX, offsetY: state.offsetY };
          panBase = null;
          downInfo = null;
        }
      }
      draw();
    }, { signal: ac.signal });

    canvas.addEventListener('pointermove', ev => {
      if (!activePointers.has(ev.pointerId)) return;
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (activePointers.size >= 2 && pinchBase) {
        const m = getTwoPointerMetrics();
        if (!m) return;
        state.zoom = computePinchZoom(pinchBase.zoom, pinchBase.dist, m.dist, 1, 3);
        state.offsetX = pinchBase.offsetX + (m.midX - pinchBase.midX);
        state.offsetY = pinchBase.offsetY + (m.midY - pinchBase.midY);
        draw();
      } else if (activePointers.size === 1 && panBase) {
        const dx = ev.clientX - panBase.x;
        const dy = ev.clientY - panBase.y;
        if (downInfo && Math.hypot(dx, dy) > 8) downInfo.moved = true;
        state.offsetX = panBase.offsetX + dx;
        state.offsetY = panBase.offsetY + dy;
        draw();
      }
    }, { signal: ac.signal });

    const stopPointer = ev => {
      if (!activePointers.has(ev.pointerId)) return;
      try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
      activePointers.delete(ev.pointerId);

      // Detect quick single-finger double-tap to toggle 100% <-> 180%
      if (downInfo && downInfo.id === ev.pointerId && !downInfo.moved && activePointers.size === 0) {
        const now = Date.now();
        if (lastTap && now - lastTap.time < 300 && Math.hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < 28) {
          state.zoom = toggleDoubleTapZoom(state.zoom, 1, 1.8);
          lastTap = null;
        } else {
          lastTap = { time: now, x: ev.clientX, y: ev.clientY };
        }
      }
      downInfo = null;

      if (activePointers.size === 1) {
        const [rem] = activePointers.values();
        panBase = { x: rem.x, y: rem.y, offsetX: state.offsetX, offsetY: state.offsetY };
        pinchBase = null;
      } else if (activePointers.size === 0) {
        panBase = null;
        pinchBase = null;
        isInteracting = false;
      }
      draw();
    };
    canvas.addEventListener('pointerup', stopPointer, { signal: ac.signal });
    canvas.addEventListener('pointercancel', stopPointer, { signal: ac.signal });
    canvas.addEventListener('lostpointercapture', stopPointer, { signal: ac.signal });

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
        curAspect = CROP_ASPECTS[aspBtn.dataset.cropAspect] ? aspBtn.dataset.cropAspect : '2:3';
        overlay.querySelectorAll('[data-crop-aspect]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.cropAspect === curAspect);
        });
        state = { zoom: 1, offsetX: 0, offsetY: 0 };
        draw();
        return;
      }
      if (ev.target.closest('#snap-crop-reset')) {
        state = { zoom: 1, offsetX: 0, offsetY: 0 };
        draw();
        return;
      }
      if (ev.target.closest('#snap-crop-cancel')) {
        finish(null);
        return;
      }
      if (ev.target.closest('#snap-crop-confirm')) {
        const outCanvas = document.createElement('canvas');
        try {
          const spec = CROP_ASPECTS[curAspect];
          const { boxW, boxH } = getStageAndBox();
          const rect = computeCropSourceRect(state, img.naturalWidth, img.naturalHeight, boxW, boxH);
          outCanvas.width = spec.outW;
          outCanvas.height = spec.outH;
          const outCtx = outCanvas.getContext('2d');
          if (!outCtx) {
            finish(null);
            return;
          }
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = 'high';
          outCtx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, spec.outW, spec.outH);
          const blob = await canvasToBlob(outCanvas, format, 0.92);
          finish(blob);
        } catch (err) {
          console.error('[Chrono] 裁剪头像失败', err);
          finish(null);
        } finally {
          outCanvas.width = 0;
          outCanvas.height = 0;
        }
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
