# Portfolio Sunset — 组合裁剪与有序退市

日期：2026-12-15。范围：本仓库插件组合从 7 个裁到 2 个，**只保留
`plugins/cds-theme`（`dsh-cds-theme`）与 `plugins/system-fonts`（`dsh-system-fonts`）**。

## 1. 裁掉什么（5 个）

| 目录 | 包名 | npm 状态（2026-12-15 实读） | 处理 |
|---|---|---|---|
| `plugins/context-rail` | `@hwfee/dsh-context-rail` | 未发布（`npm view` → E404） | 直接删除源码，无 npm 动作 |
| `plugins/genui` | `@hwfee/dsh-genui` | 已发布，latest `0.1.2`，全部版本 `0.0.0-stage, 0.1.0, 0.1.1, 0.1.2` | 源码删除；npm deprecate **待确认**（见 `market/npm-deprecate-checklist.md`） |
| `plugins/git-bash` | `@hwfee/dsh-git-bash` | 已发布，latest `0.1.2`，全部版本 `0.0.0-stage, 0.1.0, 0.1.1, 0.1.2` | 同上 |
| `plugins/predict` | `@hwfee/dsh-predict` | 已发布，latest `0.1.2`，全部版本 `0.0.0-stage, 0.1.0, 0.1.1, 0.1.2` | 同上 |
| `plugins/usage-stats` | `@hwfee/dsh-usage-stats` | 已发布，latest `0.1.5`，全部版本 `0.0.0-stage, 0.1.0, 0.1.1, 0.1.2, 0.1.3, 0.1.4, 0.1.5` | 同上 |

**不自动执行任何远端操作。** 4 个已发布包只进 `market/npm-deprecate-checklist.md`
的待确认清单；本文件不跑 `npm deprecate`、不 unpublish、不改 GitHub Release。

## 2. 仓库同步清理（已做）

- 删除 `plugins/context-rail/`、`plugins/genui/`、`plugins/git-bash/`、`plugins/predict/`、`plugins/usage-stats/`（整个目录，含 test/tools/locale）。
- `market/catalog/`：删掉 `genui`、`git-bash`、`predict`、`usage-stats` 四个 YAML，留
  `HwFee__HwFee-dsh--plugins-cds-theme.yml`、`HwFee__HwFee-dsh--plugins-system-fonts.yml`。
- `market/index.json`：由 `market/build-index.mjs` 按 `plugins/` 现有目录重建——只余
  `dsh-cds-theme`、`dsh-system-fonts` 两个条目、`appearance` 一个分类；`build-index.mjs`
  的 categories 表同步删掉 5 个旧包，说明文案改成「a Claude Design System theme and system fonts for DeepSeek Harness」。
- `tools/audit.mjs`：删掉只为 genui 设的 `DYNAMIC_CODE_EXEMPT`（含那段 40 行豁免说明）；
  所有 `plugins/` 循环自动缩小到两个插件。`tools/audit-baseline.json` 原本为空，不动。
- `tools/preflight.mjs`：`REPO_PLUGINS` 从 4 个减到 `['dsh-system-fonts','dsh-cds-theme']`；
  另外把 0.3.0-rc.2 安装自带、不在 profile dependencies 的三个 core bundle
  （`@deepseek-ai/dsh-desktop-host`、`@deepseek-ai/dsh-experimental-terminal-bundle`、
  `@deepseek-ai/dsh-experimental-plugin-market-bundle`）列为 host bundle，不再误报「bundle 不是 dependency」。
- 删除只属于旧插件的文档：`docs/genui-architecture.md`、`docs/genui-audit.md`、
  `docs/usage-stats-contract.md`、`docs/perf-audit.md`、`docs/rightbar-api-notes.md`、
  `docs/reference-absorption-ledger.md`、`docs/reference-next-wave.md`；`docs/README.md`
  的索引行同步删掉。根 README / README-zh 的插件表、章节与目录树只留两款。
- 删除只服务旧插件的 `tools/bench-usage-heatmap.mjs`、`tools/bench-usage-render.mjs`。
- 本机 DSH profile 核查：`~/.dsh/profiles/desktop/package.json` 的 dependencies 只余
  `dsh-cds-theme`、`dsh-system-fonts` 两条 `link:`；`dsh.profile.bundles` 只含这两条插件
  bundle 加 host core（`@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`,
  `@deepseek-ai/dsh-desktop-host`, `@deepseek-ai/dsh-experimental-terminal-bundle`,
  `@deepseek-ai/dsh-experimental-plugin-market-bundle`）；`node_modules/` 只有这两个 symlink；
  `cordis.patch.yml` 无旧插件行；全 `.dsh/profiles` 内容 grep 旧包名 0 命中。无失效引用需改。
- 其余历史发布记录（`market/publish-record.md`、`market/SUBMISSION.md` 等）属于已发生事实，
  不改写；只要新文档声明不再维护。

## 3. 退市边界（有序）

| 层 | 现在的状态 |
|---|---|
| 工作区源码 | 已删除（5 个目录） |
| 市场目录 / 索引 | 已删条目（只剩 2 个包） |
| npm 包 | **未动**：已发布版本仍在；`npm deprecate` 等用户确认后按 `market/npm-deprecate-checklist.md` 执行 |
| GitHub Release 资产 | 未动 |
| 本机 profile | 无旧插件 link/bundle 引用 |

用户确认后要做的只有 4 条 npm deprecate 命令（清单里有原文、范围、拟用消息与验证命令）；
不删已发布版本、不 unpublish。

