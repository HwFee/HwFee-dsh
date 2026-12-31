# 兼容矩阵与 Polyfill 台账 · DSH 0.4.1-alpha.1

**日期：2026-12-31。** 基线是运行中的 Desktop 安装：`Runtime.getVersion` 与
`resources/app.asar/dsh/package.json` 都是 **0.4.1-alpha.1**；profile `desktop` 的两个插件
仍是 `link:` 安装。基线测量时链接版本为 `0.1.11` / `0.1.3`；发布并 bump 后工作区版本为
**0.1.12** / **0.1.4**（npm 与 GitHub Release 同版本）。

**当前宿主补丁状态（16:16:23）：** 两套补丁均已 `PATCHED`；DSH 于 16:16:29 重启。
备份为 `resources/app.asar.bak-1798704983914`。

**2026-12-31 已发布：** `dsh-cds-theme@0.1.12`（[`cds-theme-v0.1.12`](https://github.com/HwFee/HwFee-dsh/releases/tag/cds-theme-v0.1.12)）与
`dsh-system-fonts@0.1.4`（[`system-fonts-v0.1.4`](https://github.com/HwFee/HwFee-dsh/releases/tag/system-fonts-v0.1.4)）。
npm 版本记录、tarball 直链与 Release 资产均已核对；完整哈希见
[`../market/publish-record.md`](../market/publish-record.md)。

本文件回答三件事：真实宿主上哪些契约还在、哪些用户路径已实测、哪些 workaround 可以退场或必须继续维护。
证据索引在 [`verification-0.4.1-alpha.1.md`](verification-0.4.1-alpha.1.md)。

## 1. 怎么复跑

```powershell
# 安装/宿主升级后先做：核对真实宿主、刷新基线（会改写 baseline）
node tools/host-contract.mjs --write docs/host-contract-baseline.json

# 真实宿主契约测试：读取 app.asar 源码与构建产物、真实 profile、补丁工具做内存重放
npm run test:host

# 补丁工具与打包副本一致性的连带检查
npm run test:tools

# profile / link / 产物新鲜度 / cookie 自检
node tools/preflight.mjs
```

`test-host-compat.mjs` 把宿主版本钉在 `0.4.1-alpha.1`。**宿主升级后它会先红，提醒重新审计并刷新基线**，
而不是带着旧断言继续绿。机器上没有安装 Desktop 时测试整体 skip，不拖垮 CI。

自动化覆盖（8 条）：

| 测试 | 断言的真实契约 |
|---|---|
| installed host is the audited version… | `app.asar` 内版本与 `host-contract-baseline.json` 一致 |
| plugin load: profile links both plugin bundles… | profile 的 `link:` 指向本仓库、`dsh.profile.bundles` 含两包、`node_modules` 可解析、产物存在 |
| theme tokens: ctx.theme.overrideTokens… | `overrideTokens(source, tokens) => disposer` 仍是公开方法 |
| font settings: host still has three roles… | `FONT_ROLES` 仅三角色、字体组无 `renderSlot`、无字体类 slot、插件注册路径仍在 |
| cold-session paste: … no inspect … sessionData read-only open | `SessionController` 无 `inspect`；`sessionData.open(id,{mode:'read'})` 是持久化读取通道；插件先走它 |
| hero headline: … wraps outermost | 官方 HOC slot 存在；`account-greeting` 会替换 children；HOC 按升序 order 嵌套；插件 `order:-1` |
| diff start lines: … patch resolves and numbers rows… | `FileDiff`/`DiffBlock` 仍无起始行；`tool.call.annotation` 无行号；0.4.1 补丁变体全部可解析；**真实内置 client.js 内存打补丁后的 `buildRows` 行号正确** |
| follow-up: conversation.hero.frame… | 海洋背板的官方 HOC 层存在（尚未迁移） |

## 2. 用户路径矩阵

| 用户路径 | 0.4.1-alpha.1 的真实契约 | 插件决策 | 自动化 / 证据 | 本机实测状态 |
|---|---|---|---|---|
| **插件加载** | profile 以 `link:` 安装两包并列入 `dsh.profile.bundles`；插件清单均可解析；两包目前都未声明 `engines.dsh` | 保持 link 开发安装；本轮不收紧版本范围（见待办） | 契约测试「plugin load」；`preflight` | ✅ `plugin_manager`：两包 `enabled:true`、`fiberPhase:"active"`；重启后版本仍 0.1.11 / 0.1.3 |
| **主题外观 / 令牌** | `ctx.theme.overrideTokens(source, tokens)` 仍公开（成对校验、叠层未变）；基线含 482 个设计令牌 | 继续官方 `overrideTokens`，组件规则走 `refine` 开关 | 契约测试「theme tokens」；插件 652 条单测 | ✅ 重启后空白首页与设置页主题正常（截图 03 / 04） |
| **设置页字体合并** | `FONT_ROLES = ['text','code','terminal']`；`FontSettingsGroup` 硬编码行、无 `renderSlot`；槽位表无字体类 slot。0.4.1 的 General 给每条注册画 `[data-slot-item]::before` 分隔线 | 保留 UI 第四角色桥接、字体目录路由与 DOM 合并；**修复两处分隔伪元素叠加**：system-fonts 折叠隐藏行用 `[data-slot-item]:has(>[data-dsf-collapsed])::before` 隐藏；主题隐藏宿主 Appearance 行时用单层 `:has(button[aria-pressed])::before` 隐藏其 wrapper 的分隔符 | 契约测试「font settings」含分隔符回归断言；system-fonts 179 条单测；主题 652 条 | ✅ 展开行并入宿主区（截图 04）；折叠粗线消失（截图 05）；Language 下分隔线与其余一致（截图 06） |
| **冷会话粘贴** | `SessionController.inspect` 已移除；`sessionData.open(id, {mode:'read'})` 可只读读取持久化 header，不恢复 Session | 活会话 → `sessionData.open` 只读 → 旧 `inspect` 特性回退；失败降级普通粘贴 | 契约测试「cold-session paste」；`paste.test.mjs` 37 条（含不调用 inspect 的断言） | ⚠️ 契约/单测通过；**尚未用真实冷会话做一次 UI 粘贴 E2E** |
| **首页标题** | 0.4.1 新增官方 `conversation.hero.headline` HOC slot；宿主 `account-greeting` 会直接替换 children；最外层=order 最小 | 主题注册 `cds-greeting`，`order:-1`，克隆标题 span 加 `data-cds-greeting-slot`；旧宿主回退结构标记 | 契约测试「hero headline」；`hero-slot.test.mjs` 7 条；实时 `Slots.listSubTree` | ✅ 重启后 slot occupant：`cds-greeting`，`order:-1`，active；空白首页显示 serif “Into the Unknown”（截图 03） |
| **编辑/写入 diff 卡片行号** | 仍无官方起始行 API：`FileDiff` 三键、`DiffBlock` 无起点属性、`tool.call.annotation` 只给 `callId/toolName`。实现从 web-frontend 搬到 `dsh-client-ui-primitives/lib/client.js` | 数据层补丁保留（锚点未变）；渲染层补丁重放到 primitives，精确锚点、未知构建 SKIPPED、数据层可单独安装 | 契约测试「diff start lines」含真实 `client.js` 的 `buildRows` 验证（已 patch 后直接读；未 patch 时内存重放）；`test-patch-asar` 10 条 | ✅ `app.asar` 两套补丁 16:16:23 已 `PATCHED`；**16:18 新 write 的会话记录已带 `oldStart/newStart`**（旧记录不回填）。⚠️ 真实卡片视觉确认待做 |
| **ASCII 海洋背景** | `conversation.hero.frame` 官方 HOC 层存在，宿主自己的品牌画布也走它 | 本轮**不迁移**，仍用既有 DOM canvas 挂载；官方层列后续 | 契约测试「follow-up: conversation.hero.frame」 | ✅ 0.4.1 空白首页海洋正常（截图 03）；迁移待做 |

范围说明：本矩阵聚焦指定五条用户路径与主题/海洋；工具行复制按钮、原生 read 路径、Markdown 表格等
**纯样式 DOM 标记**不在本轮宿主机补丁范围，已有 `host-contract.test.mjs` 与单测守卫；本轮未发现能
整体替代它们的新公开 API，未逐项迁移。

## 3. Polyfill / Workaround 台账

### 需要宿主 API 或安装归档改动的项

| Workaround | 0.4.1 的公开扩展点 | 决策 | 依据 / 风险 |
|---|---|---|---|
| 首页标题的 `data-cds-greeting` 结构标记（`hero.js` 查 `conversation.hero.*` DOM） | **有**：`conversation.hero.headline`（HOC，新增） | **退场（0.4.1 起走官方）**；旧 DOM 标记仅作 pre-0.4.1 回退，属性分开 | 官方 slot 合同、实时 occupant active、截图 03；注意 `order:-1` 才能包住 `account-greeting` |
| 海洋 canvas 作为 `[data-conversation-content]` 首子节点的 DOM 挂载（`ocean.js`） | **有**：`conversation.hero.frame`（HOC） | **有官方 API，暂不迁**（本轮列后续） | 现有挂载在 0.4.1 正常；宿主品牌画布同槽位可作迁移参照 |
| diff 起始行数据：把 `oldStart/newStart` 写进 `meta.diffs` | **无**：`FileDiff` 仍 `path/oldText/newText` | **保留数据层补丁** | 0.4.1 锚点逐字节不变；主题自绘卡片只装数据层即可显示真实行号 |
| diff 起始行渲染：宿主原生 `DiffBlock` 行上写 `data-diff-*` | **无**：`DiffHunk` 无起点，`buildRows` 只读 `hunk.lines` | **保留并重放渲染层补丁**到 `ui-primitives 0.4.1-alpha.1` | 旧 web-frontend 资产不再承载；新变体锚点精确、未知构建 SKIPPED；数据层单独安装即可 |
| 界面字体第四角色：写自有 `--dsh-font-family-ui` 并让主题 UI 规则消费 | **无**：`FONT_ROLES` 只有 `text/code/terminal` | **保留**（`cds-theme` 的 UI 变量 → `system-fonts` 的 `setFamily('ui')`） | 契约测试盯死三角色；假如官方加 UI role，此处是迁移点 |
| Windows 系统字体目录：自建 PowerShell/GDI 枚举 + `webServer` 路由 | **无**：主题文档明确不枚举本机字体，字体行是纯 `Input` | **保留自有目录路由** | 契约测试确认无字体目录 API；`queryLocalFonts` 在 DSH 仍不可用 |
| 系统字体设置行并入宿主的可折叠字体组：把 `settings.general.item` 行搬进 `FontSettingsGroup` | **无**：字体组组件不接收 `renderSlot`，只有外层 `settings.general.item/group` | **保留 DOM 合并**（可折叠、可恢复、崩溃降级） | 契约测试确认无字体 slot；重启后截图 04 实机通过；宿主形状变时由契约测试先报警 |
| 设置页导航图标的结构标记（旧路径） | **有**：`settings.section.icon` 官方 list slot | 已退场，现走官方 slot；DOM 只在旧宿主回退 | `navicon-slot.test.mjs`；参数化 id 与 section 一致 |
| 工具卡片整体重绘 | **有**：`tool.call.toolview` keyed slot（已在使用） | 不是 workaround，继续用官方接缝 | toolview 行为/优先级测试 |
| 长文本粘贴的 workspace 解析 | **无 polyfill**：使用官方 `sessions` + `sessionData.open`；旧 `inspect` 仅回退 | 修复 0.4.1 回归后保留 | 见矩阵「冷会话粘贴」；没有改宿主归档 |

### 本来就是官方 API、不算 workaround 的接缝

| 能力 | 官方通道 | 0.4.1 状态 |
|---|---|---|
| 主题令牌 | `ctx.theme.overrideTokens` | 仍支持；继续使用 |
| 主题模式读写 | `theme.setTheme / getTheme / theme/change` | 仍支持；继续使用 |
| 设置页 | `settings.section`、`settings.section.icon`、`settings.general.item` | 仍支持；继续使用 |
| 工具自绘卡片 | `tool.call.toolview` keyed slot | 仍支持；继续使用 |
| 语言文案 | `ctx.locale.register / bind` | 仍支持；继续使用 |
| 字体读写 | `ctx.theme.setFontFamily / theme/change` | 仍支持；继续使用 |

## 4. 当前进度与后续项

**已经完成（2026-12-31 16:16–16:30）：**

- **真实 `app.asar` 已 apply**：`hunk-lines` 与 `diff-start-attrs` 均 `PATCHED`（16:16:23），
  DSH 16:16:29 重启，备份 `app.asar.bak-1798704983914`。
- **补丁数据层已由真实记录证明**：16:18 的 write 结果 `meta.diffs[0]` 为
  `{ path, oldText, newText, oldStart:1, newStart:1 }`。**旧会话中补丁前的 record 仍是三键**，
  所以旧 diff 卡片不会凭空得到行号；需要做一次新的 edit/write 并查看新卡片。
- **字体折叠粗灰线与 Language 下偏粗线已修**：根因是 0.4.1 General 在 `[data-slot-item]` 上用
  `::before` 画分隔线，而 `display:none` 的行仍让 wrapper 非空：system-fonts 隐藏 8 行叠成 9px 灰带；
  主题隐藏宿主 Appearance 行后，它和 Font 组的 `::before` 叠在 Language 下。现已分别用
  `[data-slot-item]:has(> [data-dsf-collapsed])::before` 与单层
  `[data-slot-item]:has(button[aria-pressed]:not([role="switch"]))::before` 抑制；
  实机截图 05 / 06 验证。注意嵌套 `:has()` 是无效 CSS（会被整条丢弃），必须单层。
- 首页官方 HOC、字体展开合并、真实宿主契约测试 8 条均已验证。
- **发布完成（17:47–17:52）**：两包已 bump 并提交 `090ab52`；`0.1.12` / `0.1.4` 的 npm 版本记录与
tarball 200，`cds-theme-v0.1.12` / `system-fonts-v0.1.4` Release 资产 SHA-256 与发布记录一致。
- **安装矩阵与挂载验证（17:52）**：13 例中 12 通过、1 例预期 `git-subdir` 失败、0 意外失败；
  挂载验证 `ALL 2 PLUGIN(S) MOUNT CORRECTLY`。报告见 [`../market/install-matrix.md`](../market/install-matrix.md)。

**仍需完成：**

1. **`conversation.hero.frame` 海洋迁移**：官方 HOC 层可用；需要把 `ocean.js` 的 canvas 挂载从
   `[data-conversation-content]` 首子节点迁到该层，调整 hero 相位和层级规则，并补截图/回归测试。
2. **冷会话粘贴 UI E2E**：Host 契约测试 + 单测已覆盖；需要一个真实“重开应用后从侧栏打开旧会话，
   粘贴 >2000 字或 >30 行”的截图验证，确认 route 返回 file mention。
3. **新 edit/write 卡片视觉确认**：数据层已证明写入起点；请在重启后做一次**新的** edit/write，
   展开卡片确认行号；旧卡片不算。关闭「组件细化」后宿主自己的 diff 卡片行号也应验证。
   边界：本轮数据补丁只覆盖 `edit`/`write`；`apply_patch` 的 `patchPresentationMeta` 仍压回三键、
   主题自绘视图也只注册了 `edit`/`write`，如需覆盖 `apply_patch` 是下一项独立补丁。
4. **`engines.dsh` 声明**：两包目前只声明了 `engines.node`，未声明 DSH 支持范围；当前等价于
   “任意宿主版本都尝试加载”。确定只支持 0.4.x 后应显式声明，并在契约测试里核对；保留旧宿主回退
   则应在 README 写明支持边界。

## 5. 交付清单：退出 DSH → apply → 重启 → 实机截图验证 → bump / publish

> **进度（16:16–17:52）**：步骤 1（退出 + apply）与重启已完成，补丁状态 PATCHED；首页 serif、字体
> 展开/折叠、分隔线修复已实机验证；步骤 3 的 bump / publish / Release 也已完成（`0.1.12` / `0.1.4`）。
> **剩余从下面第 2) 步的新 diff / 冷会话截图开始。** 下面的 apply 命令保留为流程/其他机器的复用说明；
> 本机不要重复 apply。

### 1) 退出 DSH，应用宿主补丁

```powershell
# 先完全退出 DeepSeek Harness（不是只关窗口/刷新页面）
cd C:\Users\HwFee\Desktop\test\HwFee-dsh

node tools/patch-asar.mjs status
# 期望：hunk-lines unpatched；diff-start-attrs unpatched，且选中 primitives 0.4.1-alpha.1 变体

node tools/patch-asar.mjs apply
# 写入 app.asar.bak-<epochms> 后重打包；失败/半装时用 node tools/patch-asar.mjs revert

node tools/patch-asar.mjs status
# 期望：hunk-lines PATCHED；diff-start-attrs PATCHED；verdict 两项已装
```

> 只要主题自绘卡片行号：`node tools/patch-asar.mjs apply --patch hunk-lines`。
> 完整 `apply` 才同时改宿主原生 `DiffBlock` 的行属性。不要在 DSH 运行时 `apply`。

### 2) 重启并做真实路径截图验证

重开 DSH 后（不能只刷新页面）逐项留图，存 `assets/verify-0.4.1-alpha.1/`：

- [x] 插件列表：`dsh-cds-theme`、`dsh-system-fonts` 均启用；版本与 profile 一致（16:16 重启后 active）。
- [x] 空白首页：`Into the Unknown`（或账号问候）为 **serif 字体**；ASCII 海洋层在输入框后方、不挡文字。
      参考已拍的 [截图 03](<../assets/verify-0.4.1-alpha.1/03-blank-home-hero-slot.png>)。
- [x] 设置 → General → More font settings：Text font / Code font / Inline code / Terminal font /
      Terminal font size / Interface font / Interface size / Line height / Letter spacing 均并入可折叠字体区，
      无重复、无孤儿。参考 [截图 04](<../assets/verify-0.4.1-alpha.1/04-general-fonts-expanded-restart.png>)。
- [x] 折叠态的粗灰线已消失（8 条隐藏行分隔伪元素叠加已修）；参考
      [截图 05](<../assets/verify-0.4.1-alpha.1/05-general-fonts-collapsed-fixed.png>)。
- [ ] 冷会话粘贴：重开应用 → 打开旧会话 → 粘贴 >2000 字或 >30 行纯文本 → 出现 `.dsh-paste/*.txt`
      文件引用 chip，而不是巨型纯文本；再试一次普通短文本确认未被拦截。
- [ ] 编辑/写入卡片：做一次真实 edit 与 write，检查主题自绘卡片行号等于文件真实行号；新建文件从 1 开始；
      多 hunk 卡片各段起点正确。关闭「组件细化」后宿主自己的 diff 卡片行号也应正确（完整补丁时）。
- [x] 宿主补丁状态在重启后仍为 PATCHED，且 DSH 侧栏没有 `duplicate factory registration` /
      `invalid plugin` 等启动错误（16:16 重启后、16:18 写入记录验证）。

### 3) bump 版本与发布

```powershell
# 发布前先全量绿
cd plugins\cds-theme; npm run build; npm test
cd ..\system-fonts; npm run build; npm test
cd ..\..
npm run test:host
npm run test:tools
node tools/audit.mjs
node tools/preflight.mjs

# 版本建议
cd plugins\cds-theme
npm version patch --no-git-tag-version   # 0.1.11 -> 0.1.12（hero slot / 冷会话粘贴 / 补丁）
cd ..\system-fonts
npm version patch --no-git-tag-version   # 0.1.3 -> 0.1.4（折叠态宿主分隔线修复）

# 严格按发布顺序
# 1. npm publish（官方源；token 只从环境变量读取）
# 2. npm view <pkg> versions + 校验 tarball URL 200，确认不是只进入暂存区
# 3. 每包一个 Release tag：cds-theme-v<version> / system-fonts-v<version>
# 4. pwsh market/test-install-paths.ps1（含装/卸/重装/重复安装）并提交 install-matrix.md
# 5. pwsh market/verify-mount.ps1（node_modules 副本、row name、bundle id、Host apply）
# 6. 更新 market/catalog、index.json、SUBMISSION.md、publish-record.md、README 安装版本
# 7. 更新 docs/handoff.md 与 docs/compatibility-matrix.md 的已发布状态
```

> 发布流程的完整规则在 [`../market/SUBMISSION-FLOW.md`](../market/SUBMISSION-FLOW.md)。
> 宿主补丁随插件包发布，但**不会自动生效**：每个安装用户仍需在退出 DSH 后自行运行 `host-patch/patch-asar.mjs`。
