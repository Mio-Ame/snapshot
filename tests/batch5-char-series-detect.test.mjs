import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  detectCharacterSeriesCandidates,
  findRelatedCandidatesForChar,
  parseCharacterSeriesHint,
} from '../char-series-detect.js';

test('parseCharacterSeriesHint extracts baseName and detectedLabel across brackets and delimiters', () => {
  assert.deepEqual(parseCharacterSeriesHint('角色A [BG]'), { baseName: '角色A', detectedLabel: 'BG' });
  assert.deepEqual(parseCharacterSeriesHint('角色A (BL)'), { baseName: '角色A', detectedLabel: 'BL' });
  assert.deepEqual(parseCharacterSeriesHint('角色B·现代版'), { baseName: '角色B', detectedLabel: '现代版' });
  assert.deepEqual(parseCharacterSeriesHint('角色B·古代版'), { baseName: '角色B', detectedLabel: '古代版' });
  assert.deepEqual(parseCharacterSeriesHint('角色C v2'), { baseName: '角色C', detectedLabel: 'v2' });
  assert.deepEqual(parseCharacterSeriesHint('曲时秋 BG'), { baseName: '曲时秋', detectedLabel: 'BG' });
  assert.deepEqual(parseCharacterSeriesHint('【重制版】方祁洛'), { baseName: '方祁洛', detectedLabel: '重制版' });
  // Single-character baseName should be rejected to prevent false merging
  assert.deepEqual(parseCharacterSeriesHint('A [BG]'), { baseName: '', detectedLabel: '' });
  assert.deepEqual(parseCharacterSeriesHint('秋 BG'), { baseName: '', detectedLabel: '' });
});

test('detectCharacterSeriesCandidates groups matching series, skips unrelated and already-grouped', () => {
  const chars = [
    { id: '1', name: '角色A [BG]' },
    { id: '2', name: '角色A (BL)' },
    { id: '3', name: '角色B·现代版' },
    { id: '4', name: '角色B·古代版' },
    { id: '5', name: '角色C' },
    { id: '6', name: '角色C v2' },
    { id: '7', name: '林墨' },
    { id: '8', name: '林川' },
    { id: '9', name: '已归组角色 [BG]' },
    { id: '10', name: '已归组角色 [BL]' },
  ];
  const meta = {
    '9': { series: '已归组角色' },
    '10': { series: '已归组角色' },
  };
  const groups = detectCharacterSeriesCandidates(chars, meta);
  assert.equal(groups.length, 3);
  const names = groups.map(g => g.seriesName).sort();
  assert.deepEqual(names, ['角色A', '角色B', '角色C']);
  const groupA = groups.find(g => g.seriesName === '角色A');
  assert.deepEqual(groupA.members.map(m => m.suggestedLabel).sort(), ['BG', 'BL']);
});

test('findRelatedCandidatesForChar finds unlinked peers and excludes same-series peers', () => {
  const chars = [
    { id: '1', name: '曲时秋' },
    { id: '2', name: '曲时秋 BG' },
    { id: '3', name: '曲时秋 BL' },
    { id: '4', name: '无关角色' },
  ];
  const meta = {
    '1': { series: '曲时秋' },
    '2': { series: '曲时秋', versionLabel: 'BG' },
  };
  const cands = findRelatedCandidatesForChar('1', chars, meta);
  assert.equal(cands.length, 1);
  assert.equal(cands[0].id, '3');
  assert.equal(cands[0].suggestedLabel, 'BL');
});

test('Batch 5 UI wiring: series placeholder, per-card linking section, quick-link hint & batch detect entry', () => {
  const tabSrc = readFileSync(new URL('../card-tabs.js', import.meta.url), 'utf8');
  const seriesSrc = readFileSync(new URL('../card-series-and-books.js', import.meta.url), 'utf8');
  const actSrc = readFileSync(new URL('../card-actions.js', import.meta.url), 'utf8');

  assert.match(tabSrc, /id="snap-char-detect-series-btn"/);
  assert.match(seriesSrc, /data-char-quick-link=/);
  assert.match(seriesSrc, /data-char-ignore-link=/);
  assert.match(seriesSrc, /data-char-open-series-link=/);
  assert.match(seriesSrc, /data-char-jump-series=/);
  assert.match(seriesSrc, /data-char-unlink-series=/);

  assert.match(actSrc, /#snap-char-detect-series-btn/);
  assert.match(actSrc, /openBatchSeriesDetectModal/);
  assert.match(actSrc, /openCharSeriesLinkModal/);
  assert.match(actSrc, /applySeriesLinkToChars/);
});
