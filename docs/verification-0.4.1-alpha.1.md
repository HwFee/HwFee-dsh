# 适配验证 · DSH 0.4.1-alpha.1（2026-12-31）

运行版本由 `Runtime.getVersion` 与 `resources/app.asar/dsh/package.json` 双向确认
为 **0.4.1-alpha.1**；旧基线（`docs/host-contract-baseline.json`）是 0.3.0-rc.2。
本文件记录这次升级里**哪些补丁要退、哪些要迁、哪些坏了要修**，以及跑过的验证。

## 1. 结论速查

| 能力 | 0.4.1-alpha.1 的事实 | 处理 |
|---|---|---|
| 编辑/写入 diff 的 hunk 起始行 | **仍无官方 API**：`FileDiff` 仍只有 `path / oldText / newText`，`computeHunkDiffs`、`presentationMeta`、`narrowDiffs` 仍各自只投影这三键 | 数据层补丁 `hunk-lines` **保留**；0.4.1 上原锚点逐字节命中 |
| 宿主自己的 diff 卡片发布起点 | **仍无官方 API**；但实现从 `dsh-web-frontend` 搬到了 `dsh-client-ui-primitives/lib/client.js` | 渲染层补丁 **换目标**为 `DiffBlock.buildRows` / `head.map` / `tail.map`；旧 `web-frontend` 变体保留在工具里 |
| 首页问候语 | 0.4.1 新增官方 **`conversation.hero.headline` HOC slot**，包裹默认标题 span | 主题**改用官方 slot**（id `cds-greeting`，`order: -1`，自有属性 `data-cds-greeting-slot`）；旧宿主保留结构标记 `data-cds-greeting` 回退 |
| UI 字体角色 | `FONT_ROLES = ['text', 'code', 'terminal']` 未变；无字体目录/枚举 API，字体组内部也无 slot | `dsh-system-fonts` 的 UI 角色桥接与字体目录路由**保留** |
| 设置行合并 | 字体组内部仍无 `renderSlot`；`settings.general.group` 不能塞进行内 | 继续走 DOM 合并；0.4.1 实机展开验证通过 |
| `ctx.theme.overrideTokens` | 仍受支持，签名/成对校验/叠层语义未变 | 主题令牌层**不改** |
| `SessionController.inspect` | **已移除**（0.4.1 的 SessionController 不再有该方法） | `paste-route.js` 改用官方 `sessionData.open(id, { mode: 'read' })` 读持久化 header；旧 inspect 只作特性回退 |
| `conversation.hero.frame` | 官方 HOC 层存在（非 0.4.1 新增），可承载背板 canvas | 本轮未迁（现有 DOM 挂载实机正常）；列作可选后续 |
| `tool.call.annotation` | 0.4.1 新增，但 owner 只给 `callId / toolName`，是行尾配件位，不提供 diff 行号 | 不用于行号；未改现有 toolview |

## 2. 0.4.1 宿主表面变化（与 0.3.0-rc.2 基线相比）

`node tools/host-contract.mjs --write docs/host-contract-baseline.json`：

- 版本 0.3.0-rc.2 → **0.4.1-alpha.1**；primitives 值导出 117 → **123**（新增
  `DisclosureAccessoryProvider`、`FailureNotice`、`useRetryMenu`、`useRetryNotice` 等），
  runtime 导出 356 → **374**；设计令牌 480 → **482**（新增 `--dsw-alias-markdown-quote-bar`、
  `--dsw-corner-radius-scale`）；`data-*` 字面量 646 → **690**；SlotMap 键 140 → **151**。
- 两个插件的全部 `data-*` 选择器在新基线里仍可命中（它们自己的 `data-cds-*` / `data-dsf-*`
  除外）；新增 hook 与消失的 hook 均不在两插件使用的集合里。
- 迁移指南已逐项对照 v0.3.0-rc.2 → v0.4.1-alpha.1 的索引；没有一条指南点名 diff 起始行、
  hero 标题、字体角色或 `overrideTokens` 的变更。实际破坏是**代码层删除**（见 §1 的
  `SessionController.inspect`）而不是升级指南条目。

## 3. 行号补丁：数据仍可用，渲染层迁移

### 3.1 证据

- `dsh-tools/src/presentation.ts:34-40`：`FileDiff` 仍是 `{ path, oldText, newText }`。
- `dsh-tool-fs/src/diff.ts:56`：`diffs.push` 仍只写三键。
- `dsh-client-ui-primitives/src/client/DiffBlock.tsx:18-25, 110-126, 201-207`：
  `DiffHunk` 无起点字段；`buildRows` 只读 `hunk.lines`；卡片与行不写起点属性。
- `dsh-client-ui-primitives/lib/client.js`（1,735,722 字节）现在是 `DiffBlock` 的运行时实现；
  旧的 `dsh-web-frontend/dist/assets/index-*.js` 不再承载它。
- 数据层目标文件在 0.4.1 仍是 `dsh-tool-fs/lib/index.js`（87,382 B）与
  `dsh-client-ui-tool/lib/client.js`（176,013 B），锚点与已登记变体一致。

### 3.2 改动

- `tools/patch-asar.mjs` 的 `hunk-lines` 变体标签加上 0.4.1-alpha.1（锚点未变）。
- `diff-start-attrs` 目标更名 `diff-block-rows`，新增
  `@deepseek-ai/dsh-client-ui-primitives 0.4.1-alpha.1` 变体；`buildRows` 在每个局部 hunk
  首行写入 `start = { newStart, oldStart }`（`diff.newStart + hunk.newStart - 1`；fallback 局部
  hunk 缺起点时不写，避免 NaN），`head.map` / `tail.map` 输出
  `data-diff-new-start` / `data-diff-old-start`。
- 审阅用 diff 重命名为 `patches/dsh-diff-start-attrs.patch`；打包副本已同步；
  `patches/dsh-tool-fs-hunk-lines.patch` 的配对文件名一并更新。
- 旧 0.2.1/0.2.2 web-frontend 变体仍保留，按精确路径 + 锚点选取；未知构建仍为 SKIPPED。

### 3.3 验证

```text
node tools/patch-asar.mjs status
  hunk-lines: unpatched, 两个目标均识别为 0.4.1-alpha.1
  diff-start-attrs: unpatched, 选中 primitives 0.4.1-alpha.1 变体
  verdict: nothing installed — 当前安装归档尚未打补丁

node tools/patch-asar.mjs apply --dry-run --out .work/app-dry-run2.asar
  edit [hunk-lines] dsh-tool-fs/lib/index.js (+1230 bytes)
  edit [hunk-lines] dsh-client-ui-tool/lib/client.js (+246 bytes)
  edit [diff-start-attrs] dsh-client-ui-primitives/lib/client.js (+535 bytes)
  rebuilt archive: 249,517,087 bytes, 21,933 members
  verify: framing, offsets and every member sha256 match
```

**尚未实机生效的原因**：真实 `apply` 需要完全退出 DSH（Windows 锁定 `app.asar`）；当前会话正
运行在被验证的宿主进程里。退出后执行 `node tools/patch-asar.mjs apply`，再重开即可。

## 4. 官方 slot 退场：首页问候语

- 0.4.1 新声明 `conversation.hero.headline`（`hoc`、root、inline）；
  宿主自身也用它注册了 `account-greeting`（`dsh-client-ui-settings-account/src/client/index.ts:316-319`）。
- 主题新增 `client/src/hero-slot.js`：用 `slots.register({ name, id: 'cds-greeting', order: -1 }, ...)`
  注册外层 HOC。组件克隆宿主标题元素并加 `data-cds-greeting-slot`；当宿主内层
  `account-greeting` 自行替换 children 时，外层仍能包住它，因 `order: -1` 是最外层。
- 旧宿主（或注册失败时）回退到 `hero.js` 的结构标记，属性仍为 `data-cds-greeting`；
  两种属性互不覆盖，`createGreetingMarker.stop()` 不会摘掉官方层。
- 样式表对两个属性输出同一组 serif Display 规则。
- 实机 `cordis_inspect` 的 `Slots.listSubTree(root: 'conversation.hero.headline')` 显示：
  slot 存在，`dsh-cds-theme / cds-greeting` 是 active occupant 且 **`order: -1`**，位于
  `account-greeting` 之前（更外层）。**2026-12-31 16:00 干净重启后**新 bundle 已加载，空白首页
  截图中 “Into the Unknown” 为 serif 字体（截图 03）；不再只是 HMR 状态。
- 新增 7 条 `hero-slot.test.mjs` 覆盖：原位克隆无包装盒、同步注册不启回退、旧宿主回退、
  slot 晚声明停回退、注册失败降级、CSS 双属性同规则；`host-contract.test.mjs` 断言 slot 在基线里。

## 5. 字体插件：没有可退场的官方 API

- `dsh-client-ui-theme/src/theme-settings.ts:33`：`FONT_ROLES = ['text','code','terminal']`；
  `setFontFamily(role)` 只接受这三个角色（`.../src/client/index.ts:324-330`）。
- `dsh-client-ui-theme/README.md:40`：“accepts any installed font name; it does not enumerate local
  fonts”；字体行是普通 `Input`。
- `FontSettingsGroup.tsx:66-88` 硬编码 text/code/terminal 行，组件没有 `renderSlot`；
  槽位清单新增项里没有字体组内部 slot。`settings.general.group` 只能新建组，不能塞进宿主
  自带的折叠字体区。
- 实机 0.4.1：General →「More font settings」展开后，插件行正确并入宿主区域，看到
  Text font / Code font / Inline code / Terminal font / Terminal font size / Interface font /
  Interface size / Line height / Letter spacing；截图
  `assets/verify-0.4.1-alpha.1/02-general-fonts-expanded.png`。
- 因此 `dsh-system-fonts` 的 UI 角色桥接、字体枚举路由与 DOM 合并全保留；只刷新了契约基线中的
  版本断言。

## 6. 修掉的真实升级回归：冷会话长文本粘贴

**旧代码**：`lib/paste-route.js:187-191` 在 live `sessions.get(id).header.cwd` 不可用时调用
`sessionController.inspect(sessionId)`，再读 `inspection.meta.cwd`。

**0.4.1**：`dsh-api-session-controller/src/index.ts` 的公开方法从 `resolveAgent` / `list` /
`create` … 到 `projections`，**没有 `inspect`**；`SessionController` 的公共 API catalog
（`dsh-cordis-host-runner/src/client/api-catalog.ts:4457-4595`）同样没有。活会话无碍，
冷会话（重开应用后的历史会话、已持久化但未 attach 的 Session）会落到 409 / plain-text 回退。

**修法**：优先 `sessions.get(sessionId).header.cwd`（活会话）；否则使用官方
`ctx.sessionData.open(sessionId, { mode: 'read' })` 读取 `ReadonlySessionData.header.cwd`。
该调用只读存储、读完即关闭句柄，不恢复 Session、不获取 writer；失败只返回 null，由客户端降级为
普通文本粘贴。旧 `sessionController.inspect` 仅保留为旧宿主特性回退。

**回归测试**：`test/paste.test.mjs:741` 现在覆盖：
- live header 命中；
- 0.4.1 只走 `sessionData.open(..., { mode: 'read' })`，**不调用** inspect；
- 存储损坏/不存在返回 null；
- 旧宿主 inspect 仍可回退；
- 无服务返回 null。
该文件 37 条全过。

## 7. 跑了什么

```text
cd plugins/cds-theme && npm test      → 652 条通过，0 失败
cd plugins/system-fonts && npm test   → 179 条通过，0 失败（28 node:test + 151 自建 harness）
node tools/audit.mjs                  → all checks passed
npm run test:tools                    → host-patch 副本一致；10 条补丁工具测试 + 8 条真实宿主契约测试全过
node tools/preflight.mjs              → All checks passed — safe to launch
node tools/host-contract.mjs --write docs/host-contract-baseline.json
node tools/patch-asar.mjs apply --dry-run --out .work/app-dry-run2.asar → 三层编辑全部命中，整包校验通过
npm run test:host                    → 8 条真实宿主契约测试全过（见 docs/compatibility-matrix.md）
```

## 8. 实机截图（宿主 0.4.1-alpha.1；link 安装 0.1.11 / 0.1.3）

| 截图 | 证明什么 |
|---|---|
| `assets/verify-0.4.1-alpha.1/01-blank-home.png` | 迁移前空白首页：主题 serif 问候语（旧结构标记路径）、ASCII 海洋、输入框与侧栏样式正常 |
| `assets/verify-0.4.1-alpha.1/02-general-fonts-expanded.png` | 迁移前 General 展开字体区：插件行并入宿主区域（system-fonts 路径） |
| `assets/verify-0.4.1-alpha.1/03-blank-home-hero-slot.png` | **干净重启后**空白首页：官方 `conversation.hero.headline` HOC 路径下 `Into the Unknown` 仍为 serif，海洋正常 |
| `assets/verify-0.4.1-alpha.1/04-general-fonts-expanded-restart.png` | **干净重启后** General → More font settings 展开：字体行仍并入宿主区域，无重复/错位 |
| `assets/verify-0.4.1-alpha.1/05-general-fonts-collapsed-fixed.png` | **折叠态分隔线修复后**：Font size 行与 Enable CDS theme 之间不再有 8 条隐藏行分隔伪元素叠成的 9px 灰带 |
| `assets/verify-0.4.1-alpha.1/06-general-language-line-fixed.png` | **Language 分隔线修复后**：隐藏 Appearance 行的 wrapper 不再与 Font 组的 `::before` 叠加，Language 下的线与 Font size 下的一样是单行 |

**未做/未证**：

- **后续 16:30 补记：真实 `app.asar` 已 `apply`（两套 PATCHED），见 §9；新的 edit/write 卡片真实行号截图仍待补**，旧记录不会回填。
- 冷会话粘贴的 UI E2E：Host 契约测试与 37 条粘贴单测通过，尚未在真实旧会话上做一次粘贴并截图。
- `conversation.hero.frame` 迁移未做；发布（npm / Release）与版本 bump 已于 2026-12-31 17:47–17:52 完成（`0.1.12` / `0.1.4`），记录见 [`handoff.md`](handoff.md) 与 [`compatibility-matrix.md`](compatibility-matrix.md)。

## 9. 16:30 补记：实际 apply、写入记录与字体折叠粗线

- **实际 apply**：2026-12-31 16:16:23 写入已补丁 `app.asar`，两套补丁
  （`hunk-lines`、`diff-start-attrs`）均 `PATCHED`，备份 `app.asar.bak-1798704983914`；
  DSH 于 16:16:29 重启，`Runtime.getVersion` 仍为 0.4.1-alpha.1。
- **diff 数据层已由真实记录证明**：16:18:37 的一次 `write` 工具结果，其 `meta.diffs[0]` 键为
  `path / oldText / newText / oldStart / newStart`（本例 `oldStart:1,newStart:1`）。此前（补丁前）
  的记录仍只有三键，所以**旧会话的旧 diff 卡片不会回填行号**；需要做一次新的 edit/write。
  用主题的 `buildHunk` 对 16:35 一条 `oldStart/newStart = 136` 的真实 edit record 验算，首行号
  为 136、137…，说明新 record 的主题自绘卡片会按真实文件行号渲染；真实卡片截图仍列为后续。
- **边界**：以上数据补丁只覆盖 `edit` / `write`；`apply_patch` 的 `patchPresentationMeta` 仍会把
  diffs 压回三键，且主题的自绘 diff 视图只注册了 `edit` / `write`。若用户路径主要走
  `apply_patch`，需要追加该投影的补丁（宿主修补重新 apply）并决定由宿主卡还是主题视图承接。
- **字体设置折叠态的 9px 粗灰线**：用户截图中的线不是分隔线，也不是滚动条，而是 0.4.1
  `GeneralSection` 给每条注册的 `[data-slot-item]` 用 `::before` 画分隔线；system-fonts 折叠时只把
  8 个插件行根节点设成 `display:none`，外层 `[data-slot-item]` 仍然非空，于是宿主又为每个隐藏行
  画一条 0.5px 线，8 条叠成约 5.3 CSS px（截图/物理像素约 9px）的灰带。用 DOM 探针确认后，已在
  `plugins/system-fonts/client/src/panel.js` 增加规则隐藏 `[data-dsf-collapsed]` 行的宿主 `::before`。
  折叠态截图 05 验证消失；真实宿主契约测试增加分隔符回归断言。
- **Language 下方分隔线偏粗**：主题隐藏宿主 Appearance 行（`dark/light/system`）后，该行 wrapper 仍非空，
  宿主的 `::before` 与下一行 Font 组的 `::before` 在 Language 下相邻叠加。已在 `themeModeRules()` 增加
  单层 `:has(button[aria-pressed]:not([role="switch"]))::before { content:none; display:none }`；
  截图 06 与像素测量确认 Language / Font 两条线都只剩 1 个物理行。嵌套 `:has()` 是无效 CSS，不能用。
- 额外注意：`test-host-compat.mjs` 现在两种归档状态都处理：未打补丁时在内存重放补丁，已打补丁时
  直接读取已 patched 的 `client.js`；所以 apply 之后 `npm run test:host` 仍为 8 条全绿。
