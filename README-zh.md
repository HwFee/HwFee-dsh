[English](README.md) | **简体中文**

# HwFee-dsh

两个 **DeepSeek Harness（DSH）** 插件：一套 Claude 风格主题，一组字体与字号设置。

| 包名 | 一句话作用 | 安装名 |
|---|---|---|
| [`dsh-cds-theme`](https://www.npmjs.com/package/dsh-cds-theme) | 重做宿主外观：配色、排印、圆角、阴影，以及代码块、表格、工具卡的组件样式 | `dsh-cds-theme` |
| [`dsh-system-fonts`](https://www.npmjs.com/package/dsh-system-fonts) | 内容 / 代码 / 终端 / 界面四个字体槽，加行内代码与界面字号、行高、字距 | `dsh-system-fonts` |

每个插件是独立包，有自己的清单、预构建产物和测试。可以只装一个，也可以两个都装；关掉其中任何一个，宿主回到原样。

> **Portfolio Sunset（2026-12-15）**：另外五个插件（context-rail、genui、git-bash、predict、usage-stats）已退市并从本仓库删除。见 [`docs/portfolio-sunset.md`](docs/portfolio-sunset.md)；npm deprecate 清单等待所有者确认。

## 两个插件分别能做什么

### `dsh-cds-theme` — Claude 风格主题

设计令牌走宿主的 `overrideTokens`，组件规则一律挂在宿主公开的 `data-*` 钩子上，不碰会随构建变化的哈希类名。

- **组件细节**：空白页的衬线 Display 问候语；Markdown 表格闭合发丝外框、浅底表头、等宽数字；代码块跟随配色；工具调用统一成「一张卡」；编辑 / 写入卡片由主题自绘。
- **独立的「主题定制」设置页**（与「通用」同级）：浅色/深色/跟随系统、四种强调色、表面暖度、圆角比例、阴影强度、组件细化开关、中文优先、长文本粘贴转文件引用、首页 ASCII 海洋。
- **代码块默认换行**。

![主题下的 Python 代码块](assets/screenshot-code.png)

![设置 → 主题定制](assets/screenshot-settings-theme.png)

限制：主题依赖宿主的具体钩子与槽位，宿主改了这些钩子时，某条组件规则可能匹配不到东西，直到插件跟进更新。不想要组件样式就把「组件细化」关掉，只保留令牌。

完整设置项与实现说明：[`plugins/cds-theme/README.md`](plugins/cds-theme/README.md)。

### `dsh-system-fonts` — 字体与间距

- **四个字体槽**：内容、代码、终端沿用宿主原来的行位置，另加一个**界面字体**（未设置时跟随正文）。
- **两个像素步进器**：界面字号（10–20px）与行内代码字号（10–20px）。
- **行高与字距滑块**，拖动后立即生效。
- **Windows 字体枚举**合并 GDI 字族、注册表与字体文件里的 OpenType 名称。

![通用设置里展开的字体区](assets/screenshot-settings-fonts.png)

限制：只改字族和间距，不写 `font-weight`，也不碰配色。

行序与字体枚举：[`plugins/system-fonts/README.md`](plugins/system-fonts/README.md)。

## 安装

一次装齐，版本从官方源解析：

```powershell
pwsh market/install-all.ps1 -Profile desktop
```

安装与验证手册：[`docs/install-plugins.md`](docs/install-plugins.md)。

或逐条执行（版本写死）：

```bash
dsh plugin --profile desktop add dsh-cds-theme@0.1.12 --registry=https://registry.npmjs.org
dsh plugin --profile desktop add dsh-system-fonts@0.1.4 --registry=https://registry.npmjs.org
```

也可以把同样的包名粘进 **设置 → 插件 → 添加插件**。

**装完或卸载后要彻底退出并重开 DSH。** bundle 在应用启动时加载，刷新页面不够。

### 更新插件

已有插件时，把 [`docs/update-prompt.md`](docs/update-prompt.md) 里的「用户版」提示词粘贴给代理：它会先查询 npm 最新正式版、钉住版本安装、提醒彻底重启，并核对设置页与宿主补丁状态。手工更新就是重复上面的 `add <包名>@<目标版本>` 命令，再重启 DSH。

### 没有 npm 账号：GitHub Releases

每个包也有 `.tgz` 资产（[Releases](https://github.com/HwFee/HwFee-dsh/releases)）：

| | |
|---|---|
| Tag | `<plugin>-v<version>`，如 `cds-theme-v<version>` |
| 资产名 | `npm pack` 的文件名，如 `dsh-cds-theme-<version>.tgz` |
| 安装 | `dsh plugin --profile desktop add <资产 URL 或本地 .tgz 路径>` |

### 从源码

```bash
git clone https://github.com/HwFee/HwFee-dsh.git
cd HwFee-dsh/plugins/cds-theme
npm ci && npm run build
dsh plugin --profile desktop add link:.
```

### 版本缺失

只有官方 npm 与 GitHub Release tarball 是支持的安装渠道。请写死版本：

```bash
dsh plugin --profile desktop add dsh-cds-theme@<version> --registry=https://registry.npmjs.org
```

不锁版本的 `dsh plugin add <name>` 可能落到上一版（pnpm 从本地状态解析 `latest`）；`market/install-all.ps1` 会先问 npm 再装 `name@version`。

`dsh-cds-theme@0.1.9` 已在 npm 上标记 deprecated；请装 0.1.10 或更新（当前版本 0.1.12）。

## 字体与授权

| | |
|---|---|
| 内联为 `data:font/woff2` | **2** 个 —— 子集化的思源黑体 / 宋体（Noto），SIL OFL |
| 六款 Anthropic 字体 | 商业字体，**无再分发授权**：只声明 `local()`，**零字节随包** |
| 那六个源文件 | 已从 git 移除并被 `.gitignore` 拦住；新 clone 里没有 |

详见 [`market/PUBLISHING.md`](market/PUBLISHING.md)。

## 仓库结构

```text
HwFee-dsh/
├── plugins/
│   ├── cds-theme/        # 主题令牌 + 组件规则
│   └── system-fonts/     # 字体族与间距行
├── assets/               # README 用截图
├── market/               # 市场索引、catalog 条目、发布脚本
├── docs/                 # 证据文档（规格、宿主钩子、审计）
├── patches/              # 可选宿主补丁
└── tools/audit.mjs       # 仓库级静态审计
```

```bash
npm run build         # 重建所有插件的 client/client.js
npm test              # 每个插件的新鲜度 + 清单契约 + 行为检查
npm run audit         # unsafe DOM、观察器生命周期、令牌对、字体资产
npm run verify        # 主题专项检查
```

维护者规则（含为何重建 bundle 后必须彻底重启应用）：[AGENTS.md](AGENTS.md)。
