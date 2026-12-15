# 交接：当前状态（2026-12-15）

只写现在成立的事实。历史过程在 git 与 `market/SUBMISSION.md` 的发布记录里，这里不重述。

## 1. 组合与已发布版本

**组合已裁到两个插件（Portfolio Sunset，见 [portfolio-sunset.md](portfolio-sunset.md)）**：
`plugins/context-rail`、`plugins/genui`、`plugins/git-bash`、`plugins/predict`、`plugins/usage-stats`
已删除；其 npm 包的 deprecate 只进了待确认清单，未执行。

| 包 | 版本 | 渠道 |
|---|---|---|
| `dsh-cds-theme` | 0.1.11 | npm + `cds-theme-v0.1.11` Release |
| `dsh-system-fonts` | 0.1.3 | npm + `system-fonts-v0.1.3` Release |

完整哈希见 [`../market/publish-record.md`](../market/publish-record.md)。

## 2. 渠道

- **npm 官方源**与**GitHub Release 资产**是仅有的两个安装渠道。
- 不锁版本的安装会落到上一版：安装一律钉版本，或用 `market/install-all.ps1`。
- 安装步骤见 [`install-plugins.md`](install-plugins.md)。

## 3. 本机环境事实

- 当前已安装的 DSH 是 **0.3.0-rc.2**（`resources/app.asar` 的 `dsh/package.json`；CLI `--version` 同）。
  0.3.0-rc.2 的宿主真实 surface 与本次对齐见 [`upstream-parity-audit.md`](upstream-parity-audit.md)；
  机器可读基线是 [`host-contract-baseline.json`](host-contract-baseline.json)（`node tools/host-contract.mjs --write` 生成）。
- 本机 profile：`~/.dsh/profiles/desktop`，`dependencies` 的两条 `link:` 指向本仓库的
  `plugins/cds-theme` 与 `plugins/system-fonts`；`dsh.profile.bundles` 的插件部分只有这两个名字。
  另含 host 自带的 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、
  `@deepseek-ai/dsh-desktop-host`、`@deepseek-ai/dsh-experimental-terminal-bundle`、
  `@deepseek-ai/dsh-experimental-plugin-market-bundle`。**改完 `client/src/` 必须重建该目录的
  `client/client.js`，并彻底退出重开 DSH——不要只刷新页面。**
- 宿主归档 `app.asar` 在 0.3.0-rc.2 升级后是全新未打补丁的：`node tools/patch-asar.mjs status`
  报告 hunk-lines unpatched、diff-start-attrs SKIPPED（0.3.0 的 web-frontend 资产名不在已知变体表）。
  因此当前 diff 卡片从 1 起编号（`diffnumbers.js` 找不到 start 时诚实退化）。
- 发布 token 只在 **User** 作用域：`[Environment]::GetEnvironmentVariable('NPM_TOKEN','User')`。不要写进 npmrc。

## 4. 交付前跑什么

```sh
node tools/install-deps.mjs
cd plugins/<name> && npm run build && npm test
node tools/audit.mjs
node tools/preflight.mjs
node tools/host-contract.mjs            # 只读打印当前宿主契约计数
```

## 5. 遗留项

- 编辑卡片的真实行号依赖宿主补丁；0.3.0-rc.2 的 patch 变体尚未登记（`patch-asar status` 显示
  no supported build），不打补丁时显示 `—` 与「文件行号不可用」，不会伪造。
- `dsh-cds-theme@0.1.9` 已在 npm 上标记 deprecated（`npm deprecate`），提示升级到 0.1.10。
- 0.3.0-rc.2 的 `--dsw-font-xxs-11` 已改名为 `--dsw-font-xxxs-11`；三个已死的 token
  （`state-error-tertiary` / `sidebar-nav-item-hover` / `chat-turn-gap`）的覆盖已删，见审计文档 §2。
- Portfolio Sunset 的 4 条 npm deprecate 等用户确认（`market/npm-deprecate-checklist.md`），未执行。
