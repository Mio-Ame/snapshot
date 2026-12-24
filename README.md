# Snapshot · 快照管家

SillyTavern / TauriTavern（PC + 手机竖屏）原生扩展，采用 **左侧磨砂液态玻璃抽屉 + 贴边小耳朵把手 + Shadow DOM 隔离** 架构，支持 URL 一键安装与自动更新。

## 安装方式

1. 打开 SillyTavern 的 **扩展（Extensions）** → **安装扩展（Install Extension）**。
2. 填入仓库地址：`https://github.com/Mio-Ame/snapshot`
3. 安装后刷新页面。

也可直接克隆到：

```text
public/scripts/extensions/third-party/snapshot
```

## 入口与交互

- **魔法棒菜单（`#extensionsMenu`）**：主入口（SVG 图标 + `Snapshot`），点击切换抽屉显隐。
- **可选贴边毛玻璃把手**（22px × 46px）：默认 `top: 38vh` 贴左，支持上下拖动、松手跨中线切换贴左/贴右与位置记忆；开关与贴边方向在 Snapshot 面板内部「外观 / 设置」中调整，不向酒馆扩展设置页或输入栏注入 UI。
- **键盘快捷键**：**`Alt + S`** 切换面板显隐；**`Alt + Shift + R`** 紧急关闭自定义 CSS；**`Esc`** 逐层返回/关闭。
- **左侧滑出抽屉**：PC 宽 `380px`，手机 `82vw`（`max-width: 340px`），全高 `100dvh` 并接入 `visualViewport` 适配软键盘；点击半透明遮罩关闭。
- **二次点击防误触**：删除、覆盖、全关、切换宿主预设/User、写入原生预设文件等操作均使用按钮二次点击确认，不使用原生 `confirm()`。

## 5 大主功能 Tab

1. **快照**：搜索、分组横滑 chip、自动切换开关、批量删除、远程绑定、预设迁移 Diff 同步、快照详情二级推拉页。
2. **User**：只读预览（不静默切换宿主）、原地改名、编辑正文、一槽多版内部版本、版本对比 Diff、分身整理与撤销。
3. **世界书**：分组选择器（自动联动 `worldbook-organizer`，未安装时不残留按钮）、全局启用开关、置顶、新建条目、原地编辑、标签异常定位。
4. **预设**：只读预览、分组折叠/开关（「只看已开」下折叠按钮同样生效）、原地编辑、保存预设文件、迁移同步到快照。
5. **正则**：全局 / 当前角色 / 当前预设三范围切换、只看已开、规则详情展开与复制（模块禁用时优雅降级）。

## 外观 / DIY 液态玻璃皮肤

点击抽屉右上角调色板图标进入 **外观 / DIY** 子页：

- **4 套预设材质**：液态玻璃 / 轻雾冰晶 / 暗夜琉璃 / 跟随酒馆（实时采样酒馆主题色）。
- **实时调参**：面板主色、主文本色、强调色拾取器，以及透明度（15–100%）、模糊度（0–40px）、遮罩浓度（0–90%）实时滑块。
- **专属背景图**：本地离屏压缩后存入浏览器 `IndexedDB`，不占用酒馆配置体积。
- **自定义 CSS 方案库**：作用域仅限 Shadow DOM 内部，支持多方案保存/切换/导入导出 JSON/填入变量模板，快捷键 **`Alt + Shift + R`** 可随时紧急关闭自定义 CSS。

## 模块结构

```text
snapshot/
├── manifest.json     # SillyTavern 原生扩展清单（auto_update: true）
├── style.css         # 极简宿主侧样式（抽屉主体全在 Shadow DOM 内）
├── core.js           # 纯核心逻辑（零 DOM/宿主依赖，可直接 Node 单测）
├── api.js            # SillyTavern 原生 API 读写与快照引擎封装
├── skin.js           # 液态毛玻璃主题变量、IndexedDB 背景图与 CSS 方案库
├── drawer.js         # Shadow DOM 抽屉壳、贴边把手、二级推拉页路由与 toast
├── tabs.js           # 5 个主 Tab 渲染逻辑
├── subpages.js       # 二级推拉页与外观 / DIY / 设置面板渲染
├── index.js          # 主入口编排与事件委托
└── tests/
    └── core.test.mjs # 核心与皮肤纯函数单元测试
```

## 本地校验

```bash
npm run check
npm test
```
