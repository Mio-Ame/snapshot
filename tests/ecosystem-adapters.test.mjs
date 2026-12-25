import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  detectEcosystemPlugins,
  extractSanitizedApiVaultProfiles,
  extractStMateThemeGroups,
  normalizeStMateWorldbookGroups,
  normalizeWboWorldbookGroups,
  resolveThemeGroupAdapter,
  resolveWorldbookOrganizerAdapter,
} from '../ecosystem-adapters.js';
import { sanitizeStore } from '../core.js';
import { extractLightSettings } from '../chrono-db.js';

test('worldbook grouping priority routes WBO > st-mate > Chrono default and honors manual override', () => {
  const wbo = {
    customGroups: [{ id: 'g1', name: '古风', books: ['书A'] }],
  };
  const stMate = {
    worldbookGroups: { 现代: ['书B'] },
  };

  assert.equal(resolveWorldbookOrganizerAdapter({}).source, 'default');
  assert.equal(resolveWorldbookOrganizerAdapter({ stMateSettings: stMate }).source, 'st_mate');

  const autoWbo = resolveWorldbookOrganizerAdapter({ wboSettings: wbo, stMateSettings: stMate, preferredSource: 'auto' });
  assert.equal(autoWbo.source, 'wbo');
  assert.equal(autoWbo.settings.groups[0].name, '古风');
  assert.equal(autoWbo.settings.assignments['书A'], 'g1');

  const manualMate = resolveWorldbookOrganizerAdapter({ wboSettings: wbo, stMateSettings: stMate, preferredSource: 'st_mate' });
  assert.equal(manualMate.source, 'st_mate');
  assert.equal(manualMate.settings.groups[0].name, '现代');
  assert.equal(manualMate.settings.assignments['书B'], 'stmate:现代');

  const manualDefault = resolveWorldbookOrganizerAdapter({ wboSettings: wbo, stMateSettings: stMate, preferredSource: 'default' });
  assert.equal(manualDefault.source, 'default');
  assert.equal(manualDefault.settings, null);

  assert.equal(normalizeWboWorldbookGroups({ bookGroups: { 书X: '幻想' } }).assignments['书X'], '幻想');
  assert.equal(normalizeStMateWorldbookGroups({ worldbooks: { groups: [{ name: '剧情', items: ['书Y'] }] } }).assignments['书Y'], 'stmate:剧情');
});

test('theme grouping priority routes theme-mgr > st-mate > native list', () => {
  const stMate = {
    themeGroups: [{ name: '浅色护眼', themes: ['霜白', '米雾'] }],
  };

  assert.equal(resolveThemeGroupAdapter({ themeMgrInstalled: false, stMateSettings: null }).source, 'default');

  const mateOnly = resolveThemeGroupAdapter({ themeMgrInstalled: false, stMateSettings: stMate });
  assert.equal(mateOnly.source, 'st_mate');
  assert.deepEqual(mateOnly.data.categories, ['浅色护眼']);
  assert.equal(mateOnly.data.themeMeta['霜白'].category, '浅色护眼');

  const bothAuto = resolveThemeGroupAdapter({ themeMgrInstalled: true, stMateSettings: stMate, preferredSource: 'auto' });
  assert.equal(bothAuto.source, 'theme_mgr');

  const bothManualMate = resolveThemeGroupAdapter({ themeMgrInstalled: true, stMateSettings: stMate, preferredSource: 'st_mate' });
  assert.equal(bothManualMate.source, 'st_mate');

  assert.deepEqual(extractStMateThemeGroups({ themes: { groups: { 暗色: ['黑曜'] } } }).categories, ['暗色']);
});

test('st-api-vault extraction strictly strips all secrets and preserves only desensitized refs', () => {
  const extSettings = {
    apiVault: {
      profiles: [
        {
          id: 'vp-1',
          name: '主力反代',
          source: 'custom',
          model: 'gemini-2.5-pro',
          apiKey: 'sk-SUPER-SECRET-KEY-12345',
          secret: 'nope',
          token: 'Bearer xyz',
          headers: { Authorization: 'Bearer nope' },
          password: 'pw',
        },
      ],
    },
  };

  const list = extractSanitizedApiVaultProfiles(extSettings, { enabled: true });
  assert.deepEqual(list, [{
    id: 'vp-1',
    name: '主力反代',
    source: 'custom',
    model: 'gemini-2.5-pro',
  }]);
  const serialized = JSON.stringify(list);
  assert.doesNotMatch(serialized, /sk-SUPER-SECRET|Bearer|nope|pw|apiKey|secret|token|password|headers/i);

  assert.deepEqual(extractSanitizedApiVaultProfiles(extSettings, { enabled: false }), []);

  const clean = sanitizeStore({
    snapshots: [{
      id: 's1',
      name: '测试',
      scope: { api: true },
      api: {
        vaultProfileId: 'vp-1',
        vaultProfileName: '主力反代',
        source: 'custom',
        model: 'gemini-2.5-pro',
        apiKey: 'sk-LEAK',
      },
    }],
    settings: {
      ecosystem: { wbSource: 'st_mate', themeSource: 'theme_mgr', apiVaultEnabled: false },
    },
  });
  assert.equal(clean.snapshots[0].api.vaultProfileId, 'vp-1');
  assert.equal(clean.snapshots[0].api.vaultProfileName, '主力反代');
  assert.equal('apiKey' in clean.snapshots[0].api, false);

  const light = extractLightSettings(clean);
  assert.deepEqual(light.settings.ecosystem, {
    wbSource: 'st_mate',
    themeSource: 'theme_mgr',
    apiVaultEnabled: false,
  });
});

test('settings ecosystem card hides completely when no external plugins are detected', () => {
  const none = detectEcosystemPlugins({ extensionSettings: {}, wboActive: false, themeMgrInstalled: false });
  assert.equal(none.detectedAny, false);
  assert.equal(none.detectedList.length, 0);

  const some = detectEcosystemPlugins({
    extensionSettings: { apiVault: { profiles: [{ id: '1', name: 'P1' }] } },
    wboActive: false,
    themeMgrInstalled: false,
  });
  assert.equal(some.detectedAny, true);
  assert.equal(some.apiVault, true);

  const subSrc = readFileSync(new URL('../subpages.js', import.meta.url), 'utf8');
  assert.match(subSrc, /eco\.detectedAny \? `/);
  assert.match(subSrc, /id="snap-ecosystem-card"/);
  assert.match(subSrc, /启用小钥匙配置引用（只读脱敏）/);

  const tpSrc = readFileSync(new URL('../theme-picker.js', import.meta.url), 'utf8');
  assert.match(tpSrc, /isThemeMgr \? '<button[^>]*>美化管理<\/button>' : ''/);
});
