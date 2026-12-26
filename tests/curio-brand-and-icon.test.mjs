import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  BRAND_ICONS,
  BRAND_ICON_IDB_KEY,
  BRAND_ICON_IDB_STORE,
  adjustCrayonTargetForDarkMode,
  buildBrandTintCacheKey,
  computeCrayonBlueStrength,
  normalizeBrandIconId,
  recolorCrayonPixel,
} from '../brand-icon.js';
import { createDefaultSkinSettings, sanitizeSkinSettings } from '../skin.js';
import { resolveWorldbookOrganizerAdapter } from '../ecosystem-adapters.js';

test('brand rename to 时匣 · Curio updates visible UI without breaking internal identifiers', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.display_name, '时匣 · Curio');
  assert.equal(manifest.homePage, 'https://github.com/Mio-Ame/snapshot');

  const drawerSrc = readFileSync(new URL('../drawer.js', import.meta.url), 'utf8');
  const launcherSrc = readFileSync(new URL('../floating-launcher.js', import.meta.url), 'utf8');
  assert.match(launcherSrc, /setAttribute\('aria-label', '打开时匣 · Curio'\)/);
  assert.match(drawerSrc, /aria-label="时匣 · Curio"/);
  assert.match(launcherSrc, /el.title = '时匣 · Curio'/);
  assert.doesNotMatch(drawerSrc, /时匣 · Chrono/);
  // Preserve the menu and overlay integration points.
  assert.match(drawerSrc, /MENU_ENTRY_ID = 'chrono_extensions_menu_item'/);
  assert.match(drawerSrc, /id="chrono-overlay-root"/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /<span>时匣 · Curio<\/span>/);
  assert.doesNotMatch(idxSrc, /<span>时匣 · Chrono<\/span>/);

  const tabsSrc = readFileSync(new URL('../tabs.js', import.meta.url), 'utf8');
  assert.match(tabsSrc, /<span class="snap-brand-en">Curio<\/span>/);
  assert.doesNotMatch(tabsSrc, /<span class="snap-brand-en">Chrono<\/span>/);

  const qsSrc = readFileSync(new URL('../quick-switcher.js', import.meta.url), 'utf8');
  assert.match(qsSrc, /<span class="snap-brand-en">Curio<\/span>/);
  assert.doesNotMatch(qsSrc, /<span class="snap-brand-en">Chrono<\/span>/);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.doesNotMatch(subSrc, /Chrono 默认|内联 Chrono /);
  assert.match(subSrc, /Curio 默认/);

  const dbSrc = readFileSync(new URL('../chrono-db.js', import.meta.url), 'utf8');
  assert.match(dbSrc, /CHRONO_DB_NAME = 'st_chrono_db'/);

  const eco = resolveWorldbookOrganizerAdapter({ preferredSource: 'default' });
  assert.equal(eco.label, 'Curio 默认');
});

test('BRAND_ICONS registry, skin brandIconId default & sanitization, and crayon asset presence', () => {
  const ids = BRAND_ICONS.map(i => i.id);
  assert.ok(ids.includes('chrono-cat'));
  assert.ok(ids.includes('crayon-c-cat'));
  assert.ok(ids.includes('text-only'));
  assert.ok(ids.includes('custom'));
  assert.equal(existsSync(new URL('../assets/chrono-cat.png', import.meta.url)), true);
  assert.equal(existsSync(new URL('../assets/curio-crayon-cat.png', import.meta.url)), true);
  assert.equal(BRAND_ICON_IDB_STORE, 'avatars');
  assert.equal(BRAND_ICON_IDB_KEY, 'brandIcon');

  assert.equal(normalizeBrandIconId('crayon-c-cat'), 'crayon-c-cat');
  assert.equal(normalizeBrandIconId('invalid-id'), 'chrono-cat');
  assert.equal(normalizeBrandIconId('data:image/png;base64,AAA'), 'chrono-cat');

  const def = createDefaultSkinSettings();
  assert.equal(def.brandIconId, 'chrono-cat');
  const san = sanitizeSkinSettings({ brandIconId: 'crayon-c-cat' });
  assert.equal(san.brandIconId, 'crayon-c-cat');
  const sanBad = sanitizeSkinSettings({ brandIconId: 'data:image/png;base64,evil' });
  assert.equal(sanBad.brandIconId, 'chrono-cat');
});

test('duotone dry crayon pixel tinting preserves pure white cat face, paper grain, and dark mode lift', () => {
  // Pure white cat face stays untouched (b - r <= 8)
  assert.equal(computeCrayonBlueStrength(255, 255, 255, 255), 0);
  assert.equal(computeCrayonBlueStrength(255, 254, 255, 255), 0);
  assert.deepEqual(recolorCrayonPixel(255, 254, 255, 255, { r: 224, g: 122, b: 159 }), [255, 254, 255]);

  // Transparent pixel ignored
  assert.equal(computeCrayonBlueStrength(32, 111, 242, 0), 0);

  // Full cobalt stroke maps directly to target accent RGB (no 40% washout!)
  const sakura = { r: 224, g: 122, b: 159 };
  assert.equal(computeCrayonBlueStrength(32, 111, 242, 255), 1);
  assert.deepEqual(recolorCrayonPixel(32, 111, 242, 255, sakura), [224, 122, 159]);

  // Half-intensity paper grain pixel blends linearly between white and target
  const [mr, mg, mb] = recolorCrayonPixel(100, 145, 198, 255, sakura); // diff=98 -> t=98/180
  assert.ok(mr > 224 && mr < 255);
  assert.ok(mg > 122 && mg < 255);
  assert.ok(mb > 159 && mb < 255);

  // Dark mode lifts very dark accent colors for legibility
  const darkBase = { r: 45, g: 55, b: 68 };
  const lifted = adjustCrayonTargetForDarkMode(darkBase, true);
  assert.ok(lifted.r > darkBase.r && lifted.g > darkBase.g && lifted.b > darkBase.b);
  assert.deepEqual(adjustCrayonTargetForDarkMode(darkBase, false), darkBase);

  // Cache key follows ${iconId}:${accentHex} (with :dark suffix when dark)
  assert.equal(buildBrandTintCacheKey('crayon-c-cat', '#4E6E81'), 'crayon-c-cat:#4e6e81');
  assert.equal(buildBrandTintCacheKey('crayon-c-cat', '#4E6E81', { isDark: true }), 'crayon-c-cat:#4e6e81:dark');
});

test('Appearance icon picker, FAB image styling, and IDB custom upload wiring stay intact', () => {
  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /图标样式/);
  assert.match(subSrc, /data-skin-brand-icon=/);
  assert.match(subSrc, /id="snap-brand-icon-file"/);
  assert.match(subSrc, /id="snap-brand-icon-upload-btn"/);
  assert.match(subSrc, /id="snap-brand-icon-clear-btn"/);
  assert.match(subSrc, /data-brand-preview=/);

  const launcherSrc = readFileSync(new URL('../floating-launcher.js', import.meta.url), 'utf8');
  assert.match(launcherSrc, /\.chrono-floating-ball > img \{[^}]*width: 90%;[^}]*height: auto;[^}]*pointer-events: none;/);
  assert.match(launcherSrc, /\.chrono-floating-ball\.is-dark > img \{[^}]*mix-blend-mode: normal;/);

  const idxSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  const subpageActionsSrc = readFileSync(new URL('../drawer-subpage-actions.js', import.meta.url), 'utf8');
  assert.match(idxSrc, /loadCustomBrandIconFromIdb/);
  assert.match(subpageActionsSrc, /saveCustomBrandIconFile/);
  assert.match(subpageActionsSrc, /removeCustomBrandIcon/);
  assert.match(idxSrc, /applyBrandIconToUi/);
});
