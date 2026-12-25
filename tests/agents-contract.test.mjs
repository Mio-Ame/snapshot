import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const canonical = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
const frozen = readFileSync(new URL('../docs/用户需求-冻结-v1.md', import.meta.url), 'utf8');

test('fixed Snapshot UI requirements stay in sync across canonical and frozen contracts', () => {
  for (const requirement of [
    '480px',
    '最小 360×460px，最大 90vw×90vh',
    '四角半径 22px',
    '侧边贴边条 / 悬浮球 / 隐藏入口',
    '非模态穿透侧边栏',
    'rgba(248, 249, 252, 0.58)',
    'blur(36px) saturate(185%)',
    'rgba(255, 255, 255, 0.82)',
    'rgba(24, 27, 34, 0.84)',
    'blur(28px) saturate(185%)',
    '已移除面板背景图、自定义 CSS 方案库及收起入口重复卡片',
    '当前常驻 Token 统计',
    '#4E6E81',
    '冷雾玻璃 / 冰霜白 / 暖杏奶雾 / 黑曜暗夜',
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
    assert.ok(frozen.includes(requirement), `frozen contract is missing ${requirement}`);
  }
});
