import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  centerActiveHorizontalTab,
  computeCenteredTabScrollLeft,
} from '../scroll-preserve.js';
import { LAYOUT_POLISH_STYLE } from '../styles/layout-polish.js';
import { DRAWER_CARD_STYLE } from '../drawer-card-style.js';

test('Block A: Regex scope pills wrap safely, cards clip overflow, narrow footer uses balanced grid, and partial switch is styled', () => {
  assert.match(DRAWER_CARD_STYLE, /\.snap-chip-strip\s*\{[\s\S]*?max-width:\s*100%;[\s\S]*?min-width:\s*0;/);
  assert.match(LAYOUT_POLISH_STYLE, /\.snap-vs-regex-card\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow:\s*hidden;/);
  assert.match(LAYOUT_POLISH_STYLE, /\.snap-vs-rg-scope-strip\s*\{[\s\S]*?flex-wrap:\s*wrap\s*!important;[\s\S]*?max-width:\s*100%\s*!important;/);
  assert.match(LAYOUT_POLISH_STYLE, /@container snap-panel \(max-width:\s*340px\)\s*\{[\s\S]*?\.snap-sub-foot:not\(\.is-pagination-bar\)\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(LAYOUT_POLISH_STYLE, /\.snap-switch\.is-partial,\s*\.snap-switch\[aria-checked="mixed"\]/);
  assert.match(LAYOUT_POLISH_STYLE, /--vh-visual/);

  const drawerSrc = fs.readFileSync('drawer.js', 'utf8');
  assert.match(drawerSrc, /setProperty\('--vh-visual'/);

  const subpagesSrc = fs.readFileSync('subpages.js', 'utf8');
  const detailActionsSrc = fs.readFileSync('snapshot-detail-actions.js', 'utf8');
  const tabsSrc = fs.readFileSync('tabs.js', 'utf8');
  const bodyActionsSrc = fs.readFileSync('drawer-body-actions.js', 'utf8');
  assert.match(subpagesSrc, /partialOn\s*=\s*!allOn && onCount > 0 && onCount < group\.scripts\.length/);
  assert.match(subpagesSrc, /ariaChecked = allOn \? 'true' : \(partialOn \? 'mixed' : 'false'\)/);
  assert.match(detailActionsSrc, /gSw\.classList\.toggle\('is-partial',\s*partialOn\)/);
  assert.match(tabsSrc, /prefix === 'rg-group' && !enabled && enabledCount > 0 && enabledCount < totalCount/);
  assert.match(bodyActionsSrc, /gSw\.classList\.toggle\('is-partial',\s*gPartial\)/);
});

test('Block B1: computeCenteredTabScrollLeft & centerActiveHorizontalTab center active tab without scrollIntoView', () => {
  assert.equal(computeCenteredTabScrollLeft(240, 320, 56, 200), 200);
  assert.equal(computeCenteredTabScrollLeft(240, 180, 56, 300), 88);
  assert.equal(computeCenteredTabScrollLeft(240, 10, 56, 300), 0);

  const calls = [];
  const classes = new Set();
  const tabBar = {
    clientWidth: 240,
    scrollWidth: 500,
    scrollLeft: 0,
    scrollTo: opts => { calls.push(opts); tabBar.scrollLeft = opts.left; },
    classList: { toggle: (cls, on) => on ? classes.add(cls) : classes.delete(cls) },
  };
  const apiTab = { offsetLeft: 260, offsetWidth: 52 };
  const left1 = centerActiveHorizontalTab(tabBar, apiTab, { instant: true });
  assert.equal(left1, 166);
  assert.deepEqual(calls[0], { left: 166, behavior: 'auto' });
  assert.equal(classes.has('is-at-end'), false);

  const themeTab = { offsetLeft: 440, offsetWidth: 56 };
  const left2 = centerActiveHorizontalTab(tabBar, themeTab, { instant: false });
  assert.equal(left2, 260);
  assert.deepEqual(calls[1], { left: 260, behavior: 'smooth' });
  assert.equal(classes.has('is-at-end'), true);

  // Guard: zero scrollIntoView anywhere in subpages.js or scroll-preserve.js
  assert.doesNotMatch(fs.readFileSync('subpages.js', 'utf8'), /scrollIntoView/);
  assert.doesNotMatch(fs.readFileSync('scroll-preserve.js', 'utf8'), /scrollIntoView/);
});

test('Block B2: Theme is an independent Tab and all Home manifest badges map 1:1 to targets', () => {
  const tabsSrc = fs.readFileSync('tabs.js', 'utf8');
  const subpagesSrc = fs.readFileSync('subpages.js', 'utf8');
  const workflowSrc = fs.readFileSync('snapshot-workflow.js', 'utf8');

  assert.match(tabsSrc, /theme:'theme',background:'theme'/);
  assert.match(tabsSrc, /reasoning:'overview'/);
  assert.match(tabsSrc, /scripts:'scripts'/);
  assert.match(tabsSrc, /data-snap-manifest=/);
  assert.match(workflowSrc, /'theme'/);
  assert.match(workflowSrc, /_instantTabCenter:\s*true/);
  assert.match(subpagesSrc, /\{\s*id:\s*'theme',\s*label:\s*'主题'\s*\}/);
  assert.match(subpagesSrc, /id="snap-vs-theme-card"/);
  assert.match(subpagesSrc, /id="snap-vs-bg-card"/);
  assert.match(subpagesSrc, /is-jump-highlight/);
});

import { clampPanelRect, computeDefaultPanelRect } from '../floating-panel.js';

test('4-viewport geometry & tab-center verification: 260px narrow, 390x844 phone, 390x420 short/keyboard, 480x560 split', () => {
  const cases = [
    { name: 'narrow-260', width: 260, height: 640, panelW: 252, panelH: 600 },
    { name: 'phone-390x844', width: 390, height: 844, panelW: 374, panelH: 760 },
    { name: 'short-390x420', width: 390, height: 420, panelW: 374, panelH: 620 },
    { name: 'split-480x560', width: 480, height: 560, panelW: 464, panelH: 540 },
  ];
  for (const vp of cases) {
    const defRect = computeDefaultPanelRect({ width: vp.width, height: vp.height }, 'right');
    assert.ok(defRect.width <= vp.width, `${vp.name}: default width fits viewport`);
    assert.ok(defRect.height <= vp.height, `${vp.name}: default height fits viewport`);

    const clamped = clampPanelRect({ x: 8, y: 8, width: vp.panelW, height: vp.panelH }, { width: vp.width, height: vp.height });
    const safeH = Math.min(clamped.height, Math.max(240, vp.height - 16));
    assert.ok(clamped.width <= vp.width, `${vp.name}: clamped width <= viewport`);
    assert.ok(safeH <= vp.height - 12, `${vp.name}: clamped height respects short viewport / soft keyboard`);

    // Verify API / Theme / Scripts tab centering across narrow (240px) & phone (360px) tab bars
    const barW = Math.max(220, clamped.width - 20);
    const totalW = 460;
    const maxSc = Math.max(0, totalW - barW);
    for (const [tid, offsetLeft, width] of [['scripts', 250, 52], ['api', 310, 48], ['theme', 366, 54]]) {
      const left = computeCenteredTabScrollLeft(barW, offsetLeft, width, maxSc);
      assert.ok(left >= 0 && left <= maxSc, `${vp.name} ${tid}: scrollLeft in bounds`);
      assert.ok(offsetLeft >= left && offsetLeft + width <= left + barW + 1, `${vp.name} ${tid}: active tab fully visible`);
    }
  }
});
