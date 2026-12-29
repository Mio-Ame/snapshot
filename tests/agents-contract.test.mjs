import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canonical = readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
const frozenV1 = readFileSync(path.join(ROOT, 'docs/用户需求-冻结-v1.md'), 'utf8');
const frozenV2 = readFileSync(path.join(ROOT, 'docs/用户需求-冻结-v2.md'), 'utf8');

function collectRuntimeJsFiles(dir = ROOT, rel = '') {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules' || name === 'tests' || name === 'scripts' || name === 'docs' || name === '.githooks') continue;
    const full = path.join(dir, name);
    const nextRel = rel ? `${rel}/${name}` : name;
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectRuntimeJsFiles(full, nextRel));
    } else if (name.endsWith('.js')) {
      out.push(nextRel);
    }
  }
  return out.sort();
}

// Batch 0 ratchet baseline: legacy >600-line runtime .js files must never grow past these counts;
// all other/new runtime .js files must stay <= 600 lines.
const LEGACY_LINE_RATCHET = Object.freeze({
  'api.js': 4104,
  'core.js': 3923,
  'subpages.js': 2880,
  'index.js': 2252,
  'native-tavern-ui.js': 2185,
  'card-actions.js': 2074,
  'styles/layout-polish.js': 1873,
  'drawer-subpage-actions.js': 1703,
  'local-entry-schemes-modal.js': 1391,
  'snapshot-detail-actions.js': 1346,
  'drawer-control-style.js': 1311,
  'styles/migration-polish.js': 1252,
  'card-tabs.js': 1246,
  'styles/scheme-polish.js': 1241,
  'drawer-body-actions.js': 1209,
  'tabs.js': 1208,
  'drawer-card-style.js': 1058,
  'skin.js': 1021,
  'styles/editor-polish.js': 933,
  'quick-switcher.js': 928,
  'drawer-toolbar-actions.js': 885,
  'version-migration-view.js': 815,
  'styles/quick-switcher-polish.js': 728,
  'version-diff.js': 722,
  'drawer.js': 680,
});

const NEW_FILE_MAX_LINES = 600;

test('fixed Snapshot UI requirements stay in sync across canonical and frozen contracts (v1 & v2.3)', () => {
  for (const requirement of [
    '520px',
    '最小 360×460px，最大 90vw×90vh',
    '四角半径 22px',
    '侧边贴边条 / 悬浮球 / 隐藏入口',
    '非模态穿透侧边栏',
    'rgba(248, 249, 252, 0.58)',
    'blur(36px) saturate(185%)',
    'rgba(255, 255, 255, 0.82)',
    'rgba(24, 27, 34, 0.84)',
    'blur(28px) saturate(185%)',
    '智能氛围玻璃面板',
    '液态玻璃 / 柔雾磨砂 / 清透极简',
    '当前常驻 Token 统计',
    '#4E6E81',
    '圆润 / 利落',
    '2 + 3 Bento',
    '只钻入插件内部详情，不改变酒馆原生 Char 或 User',
    '中文 IME 组合态',
    '全局互斥、点击外部自动关闭',
    '批量打标',
    '隐藏外层裸露回收站图标',
    '完整编辑 User',
    '全局移除各页底部纯文字冗余统计/状态栏',
    '全站折叠箭头统一',
    '2 列玻璃勾选磁贴',
    '不硬截断的完整快速组合命名',
    '角色世界书独立分组筛选',
    '时匣 · Chrono',
    '只读「角色绑定」微标',
    '已挂载快捷切换胶囊条',
    '总数融入「全部 N」胶囊',
    '角色名（14px/600 主标题）+ 世界书原名（11.5px/400 副标题）',
    '注入单行「Chrono 版本」条',
    '独立「Chrono 分类」筛选条',
    '快照详情正则页反查并显示中文',
    '玻璃选择器，消除原生 `<select>` 长列表',
    '「绑定到聊天档」页面去掉 `.jsonl` 后缀',
    '暂无方案，点击上方「+ 保存」记录当前配置',
    '5px 细滚动条',
    '预设和正则共用全宽分组头',
    '独立记录与恢复推理格式模板名称',
    '首页移除底部独立底栏',
    '预设换新版和角色卡换新版',
    '迁移前快照备份',
    '统一 150ms 防抖',
    '酒馆主题名称和开场白索引',
    '默认只恢复条目开关，始终保留关键词与正文',
    '柏宝箱分组与 PT 分组结构',
  ]) {
    assert.ok(canonical.includes(requirement), `canonical contract is missing ${requirement}`);
    assert.ok(frozenV1.includes(requirement), `frozen v1 contract is missing ${requirement}`);
    assert.ok(frozenV2.includes(requirement), `frozen v2 contract is missing ${requirement}`);
  }

  assert.equal(canonical, frozenV2, 'AGENTS.md and docs/用户需求-冻结-v2.md must match verbatim');

  for (const v23Rule of [
    '§1 工程冻结规范（v2.3）',
    'st_chrono_db',
    '.chrono.json',
    '.curio.json',
    'extension_settings',
    'L0–L3',
    '100% 不透明实底',
    'iOS 实时液态玻璃模糊（实验）',
    '--fs-xs: 11px',
    '--z-toast: 120',
    'container-name: panel',
    'flex-shrink: 0; white-space: nowrap;',
    'Ghost',
    '原地两步 `armed`',
    '行数棘轮基线',
  ]) {
    assert.ok(canonical.includes(v23Rule), `AGENTS.md v2.3 missing rule: ${v23Rule}`);
  }
});

test('static contract guards: zero :has(), zero native alert/confirm/prompt, st_chrono_db intact, and file line ratchet', () => {
  const files = collectRuntimeJsFiles();
  const hasViolations = [];
  const dialogViolations = [];
  const lineViolations = [];

  for (const rel of files) {
    const content = readFileSync(path.join(ROOT, rel), 'utf8');
    const lines = content.split(/\r?\n/);

    if (/:has\(/.test(content)) {
      hasViolations.push(rel);
    }
    if (/\bwindow\.(alert|confirm|prompt)\b/.test(content)) {
      dialogViolations.push(rel);
    }

    const cap = Object.prototype.hasOwnProperty.call(LEGACY_LINE_RATCHET, rel)
      ? LEGACY_LINE_RATCHET[rel]
      : NEW_FILE_MAX_LINES;
    // Count lines identically to wc -l (trailing newline does not add an extra line)
    const lineCount = content.endsWith('\n') ? lines.length - 1 : lines.length;
    if (lineCount > cap) {
      lineViolations.push(`${rel}: ${lineCount} > ${cap}`);
    }
  }

  assert.deepEqual(hasViolations, [], `Forbidden :has() selector found in: ${hasViolations.join(', ')}`);
  assert.deepEqual(dialogViolations, [], `Forbidden window.alert/confirm/prompt found in: ${dialogViolations.join(', ')}`);
  assert.deepEqual(lineViolations, [], `File line-count ratchet exceeded:\n${lineViolations.join('\n')}`);

  const chronoDb = readFileSync(path.join(ROOT, 'chrono-db.js'), 'utf8');
  assert.ok(chronoDb.includes("'st_chrono_db'") || chronoDb.includes('"st_chrono_db"'), 'chrono-db.js must preserve st_chrono_db');
});

test('Batch 1 contract guards: zero JS inline font-size:16px, zero non-solid --snap-surface-solid !important, and all renderPaginationBar use showPageSize: true', () => {
  const files = collectRuntimeJsFiles();
  const inline16Violations = [];
  const solidSurfaceViolations = [];
  const paginationViolations = [];

  for (const rel of files) {
    const content = readFileSync(path.join(ROOT, rel), 'utf8');
    // 1. No inline style="...font-size:16px..." in JS HTML templates
    if (/style="[^"]*font-size:\s*16px/i.test(content)) {
      inline16Violations.push(rel);
    }
    // 2. No non-.is-solid-texture `--snap-surface-solid ... !important`
    for (const line of content.split(/\r?\n/)) {
      if (line.includes('--snap-surface-solid') && line.includes('!important') && !line.includes('is-solid-texture')) {
        solidSurfaceViolations.push(`${rel}: ${line.trim()}`);
      }
    }
    // 3. All renderPaginationBar({...}) call sites pass showPageSize: true
    if (rel !== 'pagination.js' && content.includes('renderPaginationBar(')) {
      const rx = /renderPaginationBar\(\{([\s\S]*?)\}\)/g;
      let m;
      while ((m = rx.exec(content)) !== null) {
        if (!/showPageSize:\s*true/.test(m[1])) {
          paginationViolations.push(rel);
        }
      }
    }
  }

  assert.deepEqual(inline16Violations, [], `Forbidden inline font-size:16px in: ${inline16Violations.join(', ')}`);
  assert.deepEqual(solidSurfaceViolations, [], `Non-solid --snap-surface-solid !important found:\n${solidSurfaceViolations.join('\n')}`);
  assert.deepEqual(paginationViolations, [], `renderPaginationBar missing showPageSize: true in: ${paginationViolations.join(', ')}`);
});

test('Batch 3 contract guards: wbo_favorites_store filtered globally, deleteWorldbookEntry present, and redundant 收起 removed', async () => {
  const { isInternalWorldbookName, filterVisibleWorldbooks } = await import('../worldbook-display.js');
  assert.equal(isInternalWorldbookName('wbo_favorites_store'), true);
  assert.equal(isInternalWorldbookName('__wbo_favorites_store__'), true);
  assert.equal(isInternalWorldbookName('普通世界书'), false);
  assert.deepEqual(
    filterVisibleWorldbooks(['A', 'wbo_favorites_store', '__wbo_favorites_store__', 'B']),
    ['A', 'B'],
  );

  const apiSrc = readFileSync(path.join(ROOT, 'api.js'), 'utf8');
  assert.match(apiSrc, /filterVisibleWorldbooks\(world_names\)/, 'api.js listWorldbooks must filter internal books');
  assert.match(apiSrc, /async deleteWorldbookEntry\(/, 'api.js must implement deleteWorldbookEntry');

  const tabsSrc = readFileSync(path.join(ROOT, 'tabs.js'), 'utf8');
  assert.ok(!tabsSrc.includes('data-wb-close='), 'tabs.js must remove redundant worldbook 收起 button');
  assert.ok(!tabsSrc.includes('data-pr-close='), 'tabs.js must remove redundant preset 收起 button');
  assert.ok(tabsSrc.includes('复制已开条目内容'), 'tabs.js toolbar menu must use 复制已开条目内容');
  assert.ok(tabsSrc.includes('复制正文') && tabsSrc.includes('创建副本') && tabsSrc.includes('删除条目'), 'tabs.js single-entry actions must distinguish 复制正文 / 创建副本 / 删除条目');
  assert.ok(tabsSrc.includes('全开筛选结果') && tabsSrc.includes('全关筛选结果'), 'tabs.js must offer filtered batch toggle buttons');
});

test('iOS 17-item polish contract guards: texture-unified blur, transparent errors, single-layer toast, overlay pagination, pure back icon, and Char detail order', () => {
  const skinSrc = readFileSync(path.join(ROOT, 'skin.js'), 'utf8');
  const subpagesSrc = readFileSync(path.join(ROOT, 'subpages.js'), 'utf8');
  const subActionsSrc = readFileSync(path.join(ROOT, 'drawer-subpage-actions.js'), 'utf8');
  assert.ok(!subpagesSrc.includes('data-skin-ios-blur'), 'subpages.js must remove standalone iOS blur toggle');
  assert.ok(!subActionsSrc.includes('data-skin-ios-blur'), 'drawer-subpage-actions.js must remove standalone iOS blur toggle handler');
  assert.ok(!skinSrc.includes('is-ios-live-blur'), 'skin.js must not gate iOS glass on is-ios-live-blur');

  const styleSrc = readFileSync(path.join(ROOT, 'chrono-polish-style.js'), 'utf8');
  assert.ok(styleSrc.includes('BATCH2_HOME_POLISH_STYLE'), 'chrono-polish-style.js must include BATCH2_HOME_POLISH_STYLE');
  assert.ok(styleSrc.includes('IOS_POLISH_FIX_STYLE'), 'chrono-polish-style.js must include IOS_POLISH_FIX_STYLE');

  const iosFixSrc = readFileSync(path.join(ROOT, 'styles/ios-polish-fix.js'), 'utf8');
  assert.match(iosFixSrc, /\.snap-toast-stack\s*\{[\s\S]*?background:\s*transparent\s*!important;[\s\S]*?box-shadow:\s*none\s*!important;/);
  assert.match(iosFixSrc, /\.snap-page-pill\s*\{[\s\S]*?pointer-events:\s*auto\s*!important;/);
  assert.match(iosFixSrc, /\.snap-btn\.snap-char-book-name\s*\{[\s\S]*?text-align:\s*left\s*!important;/);

  const indexSrc = readFileSync(path.join(ROOT, 'index.js'), 'utf8');
  assert.match(indexSrc, /bindPaginationEvents\(shell\.elOverlayRoot,/);

  const tabsSrc = readFileSync(path.join(ROOT, 'tabs.js'), 'utf8');
  assert.ok(!tabsSrc.includes('<span>返回</span>'), 'tabs.js must use pure < icon for back button without 返回 text');
  assert.ok(tabsSrc.includes('data-wb-sort-trigger="1"'), 'tabs.js must use custom glass trigger for #snap-wb-sort');
  assert.ok(tabsSrc.includes('暂无方案，点击右上角「+ 保存」创建第一个方案'), 'tabs.js must render scheme empty state guidance');

  const cardTabsSrc = readFileSync(path.join(ROOT, 'card-tabs.js'), 'utf8');
  const booksPos = cardTabsSrc.indexOf('${renderCharBoundBooksHtml(cid, boundBooks)}');
  const descPos = cardTabsSrc.indexOf('<span class="snap-char-preview-label">角色描述</span>');
  assert.ok(booksPos > 0 && descPos > booksPos, 'card-tabs.js must render 绑定世界书 above 角色描述');
  assert.ok(!cardTabsSrc.includes('<span>主世界书</span>'), 'card-tabs.js must remove duplicate 主世界书 button from 角色描述 header');

  // Ensure no runtime JS file swallows errors with vague 操作失败：请稍后重试
  for (const rel of ['index.js', 'drawer-body-actions.js', 'drawer-subpage-actions.js', 'drawer-toolbar-actions.js', 'card-actions.js', 'local-entry-schemes-modal.js', 'glass-selector.js', 'version-migration-view.js']) {
    const src = readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!src.includes('操作失败：请稍后重试') && !src.includes('操作失败，请稍后重试'), `${rel} must not use vague 操作失败：请稍后重试`);
  }
});
