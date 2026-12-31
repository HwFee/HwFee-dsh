# 交接：当前状态（2026-12-31）

只写现在成立的事实。历史过程在 git 与 `market/SUBMISSION.md` 的发布记录里，这里不重述。

## 1. 组合与已发布版本

**组合已裁到两个插件（Portfolio Sunset，见 [portfolio-sunset.md](portfolio-sunset.md)）**：
`plugins/context-rail`、`plugins/genui`、`plugins/git-bash`、`plugins/predict`、`plugins/usage-stats`
已删除；其 npm 包的 deprecate 只进了待确认清单，未执行。

| 包 | 版本 | 渠道 |
|---|---|---|
| `dsh-cds-theme` | 0.1.12 | npm + [`cds-theme-v0.1.12`](https://github.com/HwFee/HwFee-dsh/releases/tag/cds-theme-v0.1.12) Release |
| `dsh-system-fonts` | 0.1.4 | npm + [`system-fonts-v0.1.4`](https://github.com/HwFee/HwFee-dsh/releases/tag/system-fonts-v0.1.4) Release |

完整哈希见 [`../market/publish-record.md`](../market/publish-record.md)。

**2026-12-31 已发布 0.4.1-alpha.1 适配**（官方 hero slot、行号补丁迁移、冷会话粘贴修复、
system-fonts 折叠态宿主分隔线修复、Language 分隔线修复、契约基线刷新）。发布提交
`090ab52`；npm 版本与 tarball 200 均已核对，两个 Release 资产哈希与发布记录一致。
安装矩阵 13 例（12 通过、1 例预期 `git-subdir` 失败），挂载验证 `ALL 2 PLUGIN(S) MOUNT CORRECTLY`；
证据见 [`../market/install-matrix.md`](../market/install-matrix.md)。可复制的更新提示词见
[`update-prompt.md`](update-prompt.md)。

## 2. 渠道

- **npm 官方源**与**GitHub Release 资产**是仅有的两个安装渠道。
- 不锁版本的安装会落到上一版：安装一律钉版本，或用 `market/install-all.ps1`。
- 安装步骤见 [`install-plugins.md`](install-plugins.md)。
- 更新已有安装可复制 [`update-prompt.md`](update-prompt.md) 的提示词（不写死版本，先查 npm 最新正式版再钉住安装）。

## 3. 本机环境事实

- 当前已安装的 DSH 是 **0.4.1-alpha.1**（`Runtime.getVersion` 与 `resources/app.asar`
  的 `dsh/package.json` 同）。本次真实 surface 与迁移记录见
  [`verification-0.4.1-alpha.1.md`](verification-0.4.1-alpha.1.md)；
  机器可读基线 [`host-contract-baseline.json`](host-contract-baseline.json) 已刷新到 0.4.1-alpha.1
  （`node tools/host-contract.mjs --write` 生成）。用户路径兼容矩阵、polyfill 台账与交付清单见
  [`compatibility-matrix.md`](compatibility-matrix.md)。
- 本机 profile：`~/.dsh/profiles/desktop`，`dependencies` 的两条 `link:` 指向本仓库的
  `plugins/cds-theme` 与 `plugins/system-fonts`；`dsh.profile.bundles` 的插件部分只有这两个名字。
  **改完 `client/src/` 必须重建该目录的 `client/client.js`**（已重建）；bundle 在启动时加载，
  要彻底退出重开 DSH，不要只刷新页面。
- 宿主归档 `app.asar` **已于 16:16:23 打补丁**：`node tools/patch-asar.mjs status` 报
  `hunk-lines: PATCHED`、`diff-start-attrs: PATCHED`；备份 `app.asar.bak-1798704983914`，
  DSH 于 16:16:29 重启。16:18 的新 write 记录 `meta.diffs[0]` 已带 `oldStart:1/newStart:1`。
  **旧记录（补丁前）仍只有三键，旧 diff 卡片不会回填行号**；查看真实行号需做一次新 edit/write。
- 发布 token 只在 **User** 作用域：`[Environment]::GetEnvironmentVariable('NPM_TOKEN','User')`。不要写进 npmrc。

## 4. 交付前跑什么

```sh
node tools/install-deps.mjs
cd plugins/<name> && npm run build && npm test
node tools/audit.mjs
node tools/preflight.mjs
node tools/host-contract.mjs            # 只读打印当前宿主契约计数
npm run test:host                        # 8 条真实宿主契约测试（app.asar + profile + 补丁内存重放）
npm run test:tools                       # host-patch 副本一致性 + 补丁测试 + 真实宿主契约测试
node tools/patch-asar.mjs status         # 当前安装是否已打补丁
```

## 5. 遗留项

- 编辑卡片的真实行号：两套宿主补丁 16:16:23 已 `PATCHED`，新 write 的 meta 已带起点；
  **旧记录不回填**，真实卡片截图仍待用一次新 edit/write 确认。
- 本轮修掉两个真实升级回归：`SessionController.inspect` 在 0.4.1 被移除（冷会话粘贴改走
  `sessionData.open(id, { mode: 'read' })`）；以及 0.4.1 General 的 `::before` 行分隔符在
  `display:none` 行上仍保留 wrapper、造成叠线——system-fonts 隐藏的 8 行叠成 9px 灰带（截图 05），
  主题隐藏的 Appearance 行与 Font 组在 Language 下叠粗（截图 06）。两处均已用单层 `:has()` 抑制，
  **嵌套 `:has()` 是无效 CSS**。冷会话与真实新 diff 的 UI E2E 仍待补截图。
- 2026-12-31 16:00 干净重启验证：首页 serif 标题走官方 HOC slot（截图 03）、字体设置行并入
  宿主组（截图 04）；真实宿主契约测试 8 条通过，`compatibility-matrix.md` 记录了全部状态。
- 发布状态：`dsh-cds-theme@0.1.12` / `dsh-system-fonts@0.1.4` 已于 2026-12-31 发布到 npm 与
  GitHub Releases；发布记录、矩阵与市场状态见 [`../market/SUBMISSION.md`](../market/SUBMISSION.md)。
- 可选后续：`conversation.hero.frame` 官方 HOC 层可以承载 ASCII 海洋的 canvas，替代现在向
  `[data-conversation-content]` 首子节点插 canvas 的 DOM 挂载；本轮未动，实机仍正常。
- `dsh-cds-theme@0.1.9` 已在 npm 上标记 deprecated（`npm deprecate`），提示升级到 0.1.10。
- 0.3.0-rc.2 的 `--dsw-font-xxs-11` 已改名为 `--dsw-font-xxxs-11`；三个已死的 token
  （`state-error-tertiary` / `sidebar-nav-item-hover` / `chat-turn-gap`）的覆盖已删，见审计文档 §2。
- Portfolio Sunset 的 4 条 npm deprecate 等用户确认（`market/npm-deprecate-checklist.md`），未执行。
