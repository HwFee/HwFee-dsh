# DSH 0.3.0-rc.2 真机验收记录 — 2026-12-15

## 运行对象

- 安装的 DeepSeek Harness：`0.3.0-rc.2`（`resources/app.asar` → `dsh/package.json`；`dsh --version` 相同）。
- 为了不打断托管本会话的 Electron 主实例，真机 DOM 验收用的是**同一个安装的 `dsh --profile web` 真实 Web
  客户端**，独立临时 `DSH_HOME=.work/dsh-e2e-home`、profile `web`，两个插件用 `link:` 指到本仓库，
  监听 `127.0.0.1:51700`（未复用任何 fixture DOM）。
- 本轮补验重建 `plugins/system-fonts/client/client.js` 后，停止了该临时 web 进程，并用同一个
  `DSH_HOME`/端口重启后重新进入页面；桌面 Electron 主实例全程未触碰。
- 工具：ego-browser 连接真实 Chromium 页面；截图由页面自身 `page.screenshot()` 生成。

## 实机 DOM 证据（页面内 `evaluate` 原样返回）

### General 设置（默认组）

- `[data-shortcut-modal="settings"]` 存在；导航按钮：General / Theme / Models / Agent presets / Remote connection。
- `[data-slot="settings.general.item"]` 有 **12** 个直接子元素，全部是 `DIV:item`（即
  `[data-slot-item]` 包裹），没有一个 row 直接挂在 outlet 下 → 0.3.0-rc.2 的 list item root 契约生效。
- 每个 item 的实际子节点 `borderBottomWidth = 0.666667px`（DPR 1.5 下的 0.5 CSS px）→ 更新后的
  `> [data-slot-item]:not(:empty) > *` hairline 规则命中。
- `[role="switch"]` 共 5 个；本插件的 "Enable CDS theme" 是其中第一个，`className = PoE2lq_switch`
  （host primitives 的 Switch CSS-module 类），`aria-checked="true"` → **不是手写 `.dct-toggle`**；
  全设置页 `.dct-toggle` 数量 = 0。
- 实点该 Switch：`aria-checked` 从 `true` → `false`（`style#dsh-cds-theme-style` 消失，说明状态真的写入
  settings store）→ 再点回 `true`，两态都正确。
- `getComputedStyle(document.body)` 上 `--dsw-font-xxxs-11` 解析为 `calc(11px + …) "anthropic-sans", …`，
  已死的 `--dsw-font-xxs-11` 为空 → 条件 token 改名落在真正命中的 host token 上。

### Theme 自有设置页

- `[data-cds-appearance-section]` 存在，`data-slot="settings.appearance.item"` 有 12 个
  `[data-slot-item]`。
- 12 个 item row 的 `borderBottomWidth` 倒数第二个 `0.666667px`、最后一个 **`0px`** → last-child
  清除规则在新的 item root 结构下仍然准确。
- 页面内 `role="switch"` 6 个（都是 primitive Switch），手写 `.dct-toggle` = 0；
  `.dct-mode-cube` = 6（still our own deliberate mode/whale cubes）。

### system-fonts 合并进宿主字体组

点击 "More font settings" 展开后：

- `[data-dsf-row]` = **8**（Text / Code / Inline code / Terminal / Interface / Interface size / Line height / Letter spacing）；全部 `data-dsf-collapsed` 为空（已显示），parent 均为宿主折叠区 `_r_2j_`。
- 重载最终构建后，Inline code 与 Interface size 两步进器的首图标是 host 的
  `data-icon="dsw-icon-chevron-up-outline-regular"`（向下为 `…chevron-down…`）——手写 SVG 只在
  host 不导出对应 icon 的旧宿主上作为 fallback。
- `[data-dsf-covered]` = **4**（Text font / Code font / Code font size / Terminal font 四个官方行），
  被隐藏而非删除。
- 可见的 `input` 只剩 Line height / Letter spacing；三个官方 family input 与代码字号行不可见。
- `[data-slot="settings.general.item"] > [data-slot-item]` = 12。
- 截图里字体下拉（未设置的 UI 行显示实际生效的 Anthropic Sans）与 stepper / 原生界面尺寸控件均正常渲染。

### 字体菜单点开后的真实交互（2026-12-15 补验）

在 General 展开字体区后真实点击 `button.dsf-trigger[aria-label="Text font"]`：

- `aria-expanded="true"`，菜单 portal `.dsf-font-list` 出现；`.dsf-item` 共 **475** 行 =
  3 个内置项 + **472** 个真实 Windows 系统字体（Host 路由返回 494 个族，其中 22 个 symbol
  字体被面板过滤）；没有 `.dsf-note`（不是 loading，也没有 `note.error`）。
- 顶部条目依次为 Anthropic Sans / Anthropic Serif / Anthropic Mono（Built-in 组），
  0xProto Nerd Font Mono、AcadEref、AIGDT、AmdtSymbols、AMGDT、Anthropic Mono、
  Anthropic Mono Variable、Anthropic Sans Display…、AppleGothic、Arial、Arial Narrow、
  Arial Unicode MS；底部菜单项为 Default font / Reload system fonts。
- 在搜索框输入 `Segoe`：列表过滤为 **16** 项（Segoe Print / Segoe Script / Segoe UI /
  Segoe UI Semilight / Segoe UI Variable Display / … / Segoe UI Semibold / Segoe UI Variable），
  并出现 `Use “Segoe”` 手动项；`.dsf-note` 仍为空。清空或选择后搜索框重置。
- 点 Reload system fonts：发出的 `/dsh-system-fonts/fonts?refresh=1` 在页面
  `performance` 中记录 **200**（耗时 **5057 ms**，PowerShell 重新枚举），请求期间菜单保持
  打开、列表保持 475 行并显示 loading 文案，完成后无错误。

选字与持久化：

- Text font 选 **Segoe UI**：触发器显示 `Segoe UI`；computed `--dsw-font-family` 变为
  `"Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
  "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif`；宿主
  `body[style]` 写入 `--dsh-font-family-text: "Segoe UI"`；`localStorage["dsh-system-fonts/settings"]`
  记录 `uiFamily:"Segoe UI"`。
- Code font 选 **Consolas**：触发器显示 `Consolas`；computed `--ds-font-family-code` 变为
  `"Consolas", "SF Mono", "JetBrains Mono", "Fira Code", "Liberation Mono", Menlo, Courier,
  "PingFang SC", "Microsoft YaHei", monospace`；Host 写入 `--dsh-font-family-code: "Consolas"`。
- Terminal font 选 **Cascadia Mono**：触发器显示 `Cascadia Mono`，Host 写入
  `--dsh-font-family-terminal: "Cascadia Mono"`。
- 整页 reload 后（未打开设置前即检查）computed 两个 token 仍分别是 Segoe UI / Consolas，
  Host `body[style]` 仍带 `--dsh-font-family-text: "Segoe UI"` 与
  `--dsh-font-family-code: "Consolas"`；打开设置后四个触发器值保持。
- 四个字体菜单的 footer **Default font** 均实测：Text font → `Anthropic Sans`（`--dsw-font-family`
  回到 `"anthropic-sans", …`，Host `--dsh-font-family-text` 被移除）；Code font → `Anthropic Mono`
  （`--ds-font-family-code` 回到 `"anthropic-mono", …`）；Terminal font → `Default font`
  （Host `--dsh-font-family-terminal` 被移除）；Interface font → `Anthropic Sans`
  （`--dsh-font-family-ui` 被移除，`--dsw-font-family-ui` 回落正文角色）。
  隔离 profile 的 `cordis.patch.yml` 中 `ui-theme` 的三个 family 字段也回到空字符串。

路由实测（均在页面内用真实 cookie 发起，`DSH_HOME=.work/dsh-e2e-home` 的 web 实例）：

| 请求 | 结果 |
|---|---|
| 页面内 `GET /dsh-system-fonts/fonts` + cookie + `x-dsh-system-fonts: 1` | **200**，`count=494`、`supported=true`，样本含 `0xProto Nerd Font Mono` / `AcadEref` / `AIGDT` / `AmdtSymbols` / `AMGDT` |
| 同上但不带 marker 头 | **403** `{"error":"refused","reason":"missing-marker"}` |
| Node 直接 `GET /dsh-system-fonts/fonts`（无登录 cookie，带 marker） | **401** `unauthorized`（DSH 0.3.0-rc.2 `dsh-host-webserver` 默认 `auth: 'required'`） |
| 页面内 `GET /dsh-system-fonts/fonts?refresh=1` + cookie + marker | **200**（Reload system fonts 菜单项，5057 ms） |
| 页面内 `POST /dsh-cds-theme/paste` + cookie + `x-dsh-cds-theme: 1`，live session `session-a7d7c740-52d0-4a57-b877-ab974b38a5ce` | **200** `{"ok":true,"fileName":"e2e-paste-probe.txt","relativePath":".dsh-paste/e2e-paste-probe.txt","mention":"@.dsh-paste/e2e-paste-probe.txt"}` |
| 同上但不带 marker | **403** `{"error":"refused","reason":"missing-marker"}` |
| 同上但 sessionId 不存在 | **409** `{"ok":false,"reason":"no-workspace"}`（handler 已执行，鉴权通过） |
| Node 直接 `POST /dsh-cds-theme/paste`（无登录 cookie） | **401** `unauthorized` |

两条路由在 0.3.0-rc.2 的默认 `required` 策略下都走 `webserver/authorize` →
`HostConnectionService` 的 Host/Origin 栅栏 → Token 或 Desktop provider 的 Peer 选择；
页面/桌面转发器都携带对应凭据，插件自己的 marker 栅栏在授权之后继续生效。本轮只实际
启动了隔离 web profile（按约束未触碰桌面 Electron）；桌面侧从 `app.asar` 的
`forwardWebRequest` 与 `dsh-host-authentication-desktop` 静态核对：转发器删除
`host/origin/cookie/sec-fetch-site`、注入 `dsh-desktop-session=<secret>` cookie 到 owned Host，
desktop provider 把该 cookie 认成 owner Peer，Host 头为回环绑定地址，marker 头保留。

### 其余字体控件的真机实测

- **Interface font**：选 Georgia → `body[style]` 写入 `--dsh-font-family-ui: "Georgia"`，
  computed `--dsw-font-family-ui: "Georgia"`，`getComputedStyle(document.body).fontFamily`
  为 `Georgia`，storage `uiFontFamily:"Georgia"`；Default 后恢复空。
- **Interface size（uiscale.js）**：默认 14px；点增大到 15px → storage `uiFontSize:15`，
  `body[style] --dsh-font-size-ui:15px`、computed `--dsw-font-size-ui:15px`；
  `[data-slot="sidebar"]` 的“Plugins”文本从 computed 14px 变为 **15px** 且 inline
  `font-size:15px; line-height:23.57px`，`[data-shortcut-modal="settings"]` 的“General”
  同样从 14px → 15px / inline 15px / line-height 23.57px；点减小回 14px 后两处 inline
  `font-size`/`line-height` 均被移除，computed 回到 14px。
- **Inline code（发现并修复的 1px 显示偏差）**：旧实现把行内显示的 N px 原样写进
  `--dsh-code-font-size`，而宿主 `--dsh-code-font-delta: calc(var(--dsh-code-font-size,11px) - 11px)`、
  cds-theme 行内档为 `calc(12px + var(--dsh-code-font-delta))`，于是行显示 13 时实际渲染
  **14px**，从 13 减回 12 时实际仍渲染 **13px**（与行显示的 12 不符）。已改为在
  `client/src/bridge.js` 写入 `size - INLINE_CODE_BASE_PX + HOST_CODE_FONT_BASE_PX`
  （即 `N - 1` px），并重建 `client/client.js`（105947 bytes）。重启隔离 web 实例后实测：
  默认行 12 → 渲染 **12px**；增大到 13 → `body[style] --dsh-code-font-size:12px`、
  `--dsh-code-font-delta:calc(12px - 11px)`、`--dsw-font-markdown-code-font-size:
  calc(12px + calc(12px - 11px))`、在宿主真实 hash 类 `GRA1Wq_markdown` 的 `<code>` 上
  computed `font-size` = **13px**；随后 Code font 切到 Cascadia Mono 触发 `theme/change`，
  `body[style]` 仍为 `12px`、渲染仍为 **13px**；减回 12 → `--dsh-code-font-size:11px`、
  delta `calc(11px - 11px)`、渲染 **12px**。回归测试已更新并在旧实现上确认变红（2 项失败、
  exit 1），还原新实现后全绿。
- **Line height**：把 `input[aria-label="Line height"]` 用键盘 ArrowLeft 5 次 → 读数
  `95%`，storage `lineHeightPct:95`，computed
  `--dsw-font-markdown-base-line-height: calc(calc(20px + calc(14px - 14px)) * 0.95)`；
  End 回 100 后规则移除、token 回默认。
- **Letter spacing**：ArrowRight 一次 → 读数 `+0.01em`，storage `trackingEm:1`，
  `style#dsh-system-fonts-style` 出现 `[class*="markdown"] { letter-spacing: 0.01em !important; }`；
  空会话没有已渲染消息，因此在 live 页面内临时挂载了一个带当前 CSSOM 真实 hash 类
  `GRA1Wq_markdown` 的元素并测量（测完移除）：computed `letter-spacing: 0.14px`（14px×0.01），
  `line-height: 19px`（20px×0.95）；ArrowLeft 回 0 后该规则从 stylesheet 消失。

## 截图（已逐张查看）

四张都在 `assets/verify-0.3.0-rc.2/`：

| 文件 | 画面 | 证明什么 |
|---|---|---|
| [`01-settings-general.png`](../assets/verify-0.3.0-rc.2/01-settings-general.png) | General / Preferences 卡片 + "Enable CDS theme" 开关 | 原生 Switch（36×20 clay 轨道/白色 thumb）、新分组卡片布局、hairline 正常 |
| [`02-settings-theme.png`](../assets/verify-0.3.0-rc.2/02-settings-theme.png) | Theme 页：Theme mode 三选、Accent 四色、Warmth / Radius / Elevation 滑杆、Refine 与 Thinking-label 两个原生 Switch | 自有 section 与 12 行渲染；`dct-toggle` 已消失，只剩 host Switch |
| [`03-settings-fonts-expanded.png`](../assets/verify-0.3.0-rc.2/03-settings-fonts-expanded.png) | General 字体区展开：Text font (Anthropic Sans)、Code font、Inline code 12px、Terminal font、Terminal font size、Interface font | 4 个官方行被覆盖，8 个插件行排在 region 内，布局无错位/无重复 |
| [`04-settings-fonts-menu-open.png`](../assets/verify-0.3.0-rc.2/04-settings-fonts-menu-open.png) | General 字体区展开后点开 Text font 下拉：Built-in 组 + 真实 Windows 系统字体（0xProto Nerd Font Mono、AcadEref、AIGDT、AmdtSymbols、AMGDT、Anthropic Mono、AppleGothic、Arial、Arial Narrow、Arial Unicode MS…）+ Default font / Reload system fonts footer | 下拉菜单真实打开、`.dsf-font-list` 有 475 行真实字体且无 error/loading note；与图标、布局无重叠 |

四张均已人工看图：没有水平滚动，没有重叠、没有空白行，主题颜色/字体一致；第一张下方的 Chat
experience 分组与 Preferences 卡片边界清楚（这是 host 0.3.0 的新 group 结构）；第四张菜单
portal 完整显示在视口内，系统字体列表和 footer 均清晰可读。

## 命令结果

| 命令 | 结果 |
|---|---|
| `npm test`（根，跑两个插件） | **exit 0**，`2/2 plugins passed test`；node:test 各套件 672 pass / 0 fail，另有 3 个 custom harness 报 126 / 5 / 20 pass 0 fail（补验修复后重跑仍 exit 0） |
| `node tools/audit.mjs` | **exit 0**，2 plugins，全部 checks passed；cds-theme 七类开关、system-fonts 零布尔开关 |
| `node tools/preflight.mjs` | **exit 0**，profile desktop 检查通过（profile bundles/link/patch/cookies） |
| `node plugins/cds-theme/tools/verify.mjs` | **exit 0**（主题自身 73+ 断言） |
| `npm run test:tools` | **exit 0**，10 pass；已按 0.3.0-rc.2 更新 "installed archive" 的诚实降级断言 |
| `node tools/host-contract.mjs --write docs/host-contract-baseline.json` | DSH 0.3.0-rc.2；primitives 117 source exports / 356 runtime；480 design tokens；646 `data-*`；140 slots |
| `node tools/patch-asar.mjs status` | hunk-lines unpatched（host 文本仍匹配旧 variant）；diff-start-attrs SKIPPED（0.3.0 的 web-frontend 不再含 DiffBlock 行构造器）；verdict: nothing installed |

纯逻辑单测不适用截图（按仓库规则明示）：token/桥接/CSS 文本/格式化等无界面；所有可截图场景已在上表四张真实页面截图中覆盖。
