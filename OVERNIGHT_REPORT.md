# Chrono 通宵开发报告

执行分支：按用户后续授权直接使用 main。初始工作区干净。AGENTS.md 与契约测试禁止修改。

## Round 1
- 完成项：移动端小面板默认居中且保留自由拖拽/缩放；扩大尺寸；顶栏透明；方案徽章图标与具体值。
- 扫描发现：旧测试要求顶栏读取变量，因此在顶栏局部将该变量设为 transparent，保留主题接口和既有契约。
- 修改文件：quick-switcher-model.js、quick-switcher.js、styles/quick-switcher-polish.js、core.js、tabs.js、drawer-card-style.js。
- 新增单测：模块名称值提取 1 项；更新移动端定位断言。
- 门禁：npm run check && npm test 全绿（41 个测试文件）。
- Commit Hash：本轮提交见 git log（下一轮补录）。
- 跳过或需人工确认项：真实 iOS 触控手柄体验待真机验证；没有酒馆运行实例。

## Round 2
- 完成项：模块级恢复互斥锁、按 ID 跳转/保留目标、精准删除、清空；历史摘要；连续相同状态去重；主面板操作历史子页与小面板紧凑历史。
- 扫描发现：原恢复直接弹出栈顶且无跨入口锁；现所有入口共享锁，finally 释放。
- 修改文件：api.js、timelines.js、index.js、subpages.js、drawer-subpage-actions.js、quick-switcher.js。
- 新增单测：去重、并发忙态、栈底恢复保留历史共 3 项。
- 门禁：双门禁全绿，42 个测试文件。
- Commit Hash：本轮见后续提交索引；Round 1：3215c491f896c0ccd9cb91fc0b0f7289dcdacdbb。
- 跳过或需人工确认项：无酒馆实例，历史回溯的宿主效果待集成验证；历史现有备份内容仅覆盖已实现的状态模块。

## Round 3
- 完成项：原生分组触发器内容差异检查，避免同步时重复销毁自身 DOM。
- 扫描发现：本版本实际含 8 个 MutationObserver；原生列表已有重入标志、renderSig 与 takeRecords 清空自身变更；panel 观察器仅在插件栏缺失时同步；悬浮球捕获状态已有差异判断；主题监听已 150ms 合并。未发现所列宿主刷新调用在分组循环内重复派发。
- 修改文件：native-tavern-ui.js。
- 新增单测：内容幂等写入、列表观察器事务守卫共 2 项。
- Commit Hash：Round 2 为 99453d0；本轮见最终索引。
- 跳过或需人工确认项：Light DOM 样式以 chrono 专属节点为边界；无宿主可运行，闪烁/崩溃仍需真实酒馆验证，不能据静态审查宣称彻底消除。

## Round 4
- 完成项：视口事件 rAF 合并并在 abort 取消；Shadow DOM 硬编码 blur 后加统一变量覆盖；iOS/无模糊使用不透明主题壳层。
- 扫描发现：首页/子页已有 IME 控制器，原生分组搜索已有 isComposing + 120ms 防抖；主题 resize 已 150ms 合并。保留原材质声明作为 CSS 回退以维持既有契约测试。
- 修改文件：frame-scheduler.js、drawer.js、native-tavern-ui.js、quick-switcher.js、skin.js、drawer 样式与 polish 样式。
- 新增单测：rAF 合并和生命周期取消 1 项。
- Commit Hash：Round 3 为 2c3b8b6；本轮见最终索引。
- 跳过或需人工确认项：真实 WKWebView GPU 性能与软键盘动画需要真机；尚未测量帧率。

## Round 5
- 完成项：新增可重复 CSS 声明统计脚本；分页胶囊与小面板暗色条目/分段背景改用主题变量；预览包裹层去掉内嵌底色。
- 扫描发现：背景并非都应删除，材质预览和遮罩承担明确功能，保留。脚本 scripts/audit-styles.mjs 可按当前版本重算每个文件的背景/亮白/模糊声明数。
- 修改文件：scripts/audit-styles.mjs、styles/editor-polish.js、styles/quick-switcher-polish.js。
- 新增单测：无；CSS 使用全量既有契约验证。
- Commit Hash：Round 4 为 5e7568b；本轮见最终索引。
- 跳过或需人工确认项：未完成所有自定义色、透明宿主背景的像素对比度测量，不能保证全站文字均达 4.5；无根据地全删背景会破坏信息层级，未执行。

## Round 6
- 完成项：主内容和子页异步点击统一所有权锁与按钮执行中禁用；子页导航清确认态；关闭抽屉清批量选择；人设批量清理/撤销中的静默错误改中文提示。
- 扫描发现：局部条目方案已有 busy/finally；关闭抽屉按既有契约保留未保存草稿，未强制丢弃编辑数据。
- 修改文件：action-gate.js、drawer-body-actions.js、drawer-subpage-actions.js、drawer.js、index.js。
- 新增单测：重复事件不能释放他人锁，且恢复原禁用状态 1 项。
- Commit Hash：Round 5 为 6476cb1；本轮见最终索引。
- 跳过或需人工确认项：没有覆盖每个外部扩展的写操作路径；批量处理中部分失败提示后仍继续其他条目。

## Round 7
- 完成项：5 类视口几何回归（11 组尺寸含 375×200 键盘矮屏与 2560 宽屏）；视口读取保留 offsetLeft；历史卡片长标题/动作换行与短屏间距；触屏右下角缩放热区扩大并留内容间隔。
- 扫描发现：现有抽屉已用 visualViewport/100dvh 与安全区；sticky 位于迁移步骤和快照局部列表，未盲目移除外壳裁切，避免圆角内容漏出。
- 修改文件：drawer.js、subpages.js、styles/layout-polish.js。
- 新增单测：5 类视口参数化测试。
- Commit Hash：Round 6 为 339b060；本轮见最终索引。
- 跳过或需人工确认项：这些是模型几何测试，不是完整浏览器截图或真实设备验收。折叠屏分屏、Popover 贴边、所有弹窗的实测未完成。
