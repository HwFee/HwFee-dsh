# DSH 0.3.0-rc.2 真机验收记录 — 2026-12-15

## 运行对象

- 安装的 DeepSeek Harness：`0.3.0-rc.2`（`resources/app.asar` → `dsh/package.json`；`dsh --version` 相同）。
- 为了不打断托管本会话的 Electron 主实例，真机 DOM 验收用的是**同一个安装的 `dsh --profile web` 真实 Web
  客户端**，独立临时 `DSH_HOME=.work/dsh-e2e-home`、profile `web`，两个插件用 `link:` 指到本仓库，
  监听 `127.0.0.1:51700`（未复用任何 fixture DOM）。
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

## 截图（已逐张查看）

三张都在 `assets/verify-0.3.0-rc.2/`：

| 文件 | 画面 | 证明什么 |
|---|---|---|
| [`01-settings-general.png`](../assets/verify-0.3.0-rc.2/01-settings-general.png) | General / Preferences 卡片 + "Enable CDS theme" 开关 | 原生 Switch（36×20 clay 轨道/白色 thumb）、新分组卡片布局、hairline 正常 |
| [`02-settings-theme.png`](../assets/verify-0.3.0-rc.2/02-settings-theme.png) | Theme 页：Theme mode 三选、Accent 四色、Warmth / Radius / Elevation 滑杆、Refine 与 Thinking-label 两个原生 Switch | 自有 section 与 12 行渲染；`dct-toggle` 已消失，只剩 host Switch |
| [`03-settings-fonts-expanded.png`](../assets/verify-0.3.0-rc.2/03-settings-fonts-expanded.png) | General 字体区展开：Text font (Anthropic Sans)、Code font、Inline code 12px、Terminal font、Terminal font size、Interface font | 4 个官方行被覆盖，8 个插件行排在 region 内，布局无错位/无重复 |

三张均已人工看图：没有水平滚动，没有重叠、没有空白行，主题颜色/字体一致；第一张下方的 Chat
experience 分组与 Preferences 卡片边界清楚（这是 host 0.3.0 的新 group 结构）。

## 命令结果

| 命令 | 结果 |
|---|---|
| `npm test`（根，跑两个插件） | **exit 0**，`2/2 plugins passed test`；node:test 各套件 672 pass / 0 fail，另有 3 个 custom harness 报 126 / 5 / 20 pass 0 fail |
| `node tools/audit.mjs` | **exit 0**，2 plugins，全部 checks passed；cds-theme 七类开关、system-fonts 零布尔开关 |
| `node tools/preflight.mjs` | **exit 0**，profile desktop 检查通过（profile bundles/link/patch/cookies） |
| `node plugins/cds-theme/tools/verify.mjs` | **exit 0**（主题自身 73+ 断言） |
| `npm run test:tools` | **exit 0**，10 pass；已按 0.3.0-rc.2 更新 "installed archive" 的诚实降级断言 |
| `node tools/host-contract.mjs --write docs/host-contract-baseline.json` | DSH 0.3.0-rc.2；primitives 117 source exports / 356 runtime；480 design tokens；646 `data-*`；140 slots |
| `node tools/patch-asar.mjs status` | hunk-lines unpatched（host 文本仍匹配旧 variant）；diff-start-attrs SKIPPED（0.3.0 的 web-frontend 不再含 DiffBlock 行构造器）；verdict: nothing installed |

纯逻辑单测不适用截图（按仓库规则明示）：token/桥接/CSS 文本/格式化等无界面；所有可截图场景已在上表三张真实页面截图中覆盖。
