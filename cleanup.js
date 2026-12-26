// Cleanup steps are independent: one failing hook must never strand an overlay.
export function finishCleanup(steps, finish, warn = err => console.warn('[Chrono] 清理失败', err)) {
  try {
    for (const step of steps) {
      try { step(); } catch (err) { warn(err); }
    }
  } finally { finish(); }
}
