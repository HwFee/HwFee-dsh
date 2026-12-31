# 更新提示词 · Update prompt

把下面这段直接粘贴给 DSH / Codex / Claude 等代理，就能让它按本仓库验证过的顺序更新插件或适配新的 DSH。
提示词不写死版本号：先读 npm 上的最新正式版，再钉住版本安装。

## 用户版 · 更新已安装的插件

```text
请帮我把 DSH 插件更新到最新正式版，并确认更新后真的生效。只改插件版本，不要改我的设置、会话和 profile 里的其他内容。

1. 先报告：当前 DSH 版本、我的 profile 名（默认可能是 desktop）、dsh-cds-theme 与 dsh-system-fonts 已安装的版本；再查询 npm 上这两个包最新的正式版（不要预发布版），并确认 GitHub Release 是否有同一版本。
2. 安装一律钉版本，使用官方源：
   dsh plugin --profile <profile> add dsh-cds-theme@<version> --registry=https://registry.npmjs.org
   dsh plugin --profile <profile> add dsh-system-fonts@<version> --registry=https://registry.npmjs.org
   如果某个包现在是 link: 本地链接安装，不要直接覆盖：先告诉我，确认源码已提交并推送或先备份，再决定是否切换来源。
3. 安装完成后提醒我彻底退出并重开 DSH，不要只刷新页面；重启后核对设置 → 插件里的版本与启用状态，以及主题定制页、通用设置 → 更多字体设置的展开/折叠是否正常。
4. 如果 DSH 自身刚升级过，且我需要 edit/write 卡片显示真实文件行号：先读仓库的 docs/compatibility-matrix.md 与最新 docs/verification-*.md（https://github.com/HwFee/HwFee-dsh/tree/master/docs），确认本机 app.asar 在支持列表里。不要在 DSH 运行时替换 app.asar；补丁只能在完全退出后，用已安装包里的 node <profile 目录>/node_modules/dsh-cds-theme/host-patch/patch-asar.mjs status → apply（或仓库的 node tools/patch-asar.mjs）应用。旧会话的 diff 记录不会回填行号，需新建一次 edit/write 验证；apply_patch 当前不在此补丁范围内。
5. 更新后如有异常，报告 DSH 版本、两个插件版本、profile 和具体现象，并把插件退回上一版锁定版本；不要猜测修改宿主 app.asar，也不要把 npm token 写进文件。
```

## 维护者版 · DSH 升级后适配并发布

适用于这个仓库本身。宿主大版本变化后，先做契约审计，再改代码、发包与更新市场材料。

```text
你在 HwFee-dsh 仓库里工作。目标：让 dsh-cds-theme 与 dsh-system-fonts 适应当前安装的 DSH，并完成一次可验证的发布。先完整阅读 AGENTS.md、market/SUBMISSION-FLOW.md、docs/compatibility-matrix.md 和最新的 docs/verification-*.md，再动手。

1. 核对真实宿主：Runtime.getVersion 与 app.asar 里的 dsh/package.json 版本一致；刷新基线 node tools/host-contract.mjs --write docs/host-contract-baseline.json；运行 npm run test:host 与 npm run test:tools，确认哪条契约先红。
2. 逐项审计真实 surface：官方 slot / HOC、token 方法、字体角色与设置行、冷会话粘贴 API、edit/write diff 投影。能用官方 API 就删掉对应 polyfill 并更新台账；不能用的才保留 workaround，并写清为什么。
3. 宿主补丁（真实行号）：先 node tools/patch-asar.mjs status。只有目标构建已登记才可 apply，且必须在 DSH 完全退出后执行；status 报 unavailable 时不要 apply，只装 hunk-lines 数据层或不启用行号。DSH 升级会覆盖 app.asar，每次升级后都要重新 status。明确边界：当前补丁只覆盖 edit/write，旧会话记录不回填，apply_patch 未覆盖。
4. 改了 client/src 必须 npm run build，并跑 npm test、npm run test:tools、node tools/audit.mjs、node tools/preflight.mjs；涉及界面或契约的改动必须留下真实重启后的截图和验证记录。回归测试要验证改回旧代码会变红。
5. 发布严格按 market/SUBMISSION-FLOW.md：先 bump 版本并更新钉版本的安装说明与 README，再提交并 push 代码（link: 安装切到 npm 前必须先有远端备份），然后 pwsh market/publish-pending.ps1，核对 npm view 与 tarball 200；每个包建自己的 Release，资产 shasum 必须等于 npm dist.shasum；再跑 market/test-install-paths.ps1 与 market/verify-mount.ps1，更新 market/index.json、catalog、SUBMISSION.md、publish-record.md、install-matrix.md 和 docs/handoff.md，最后提交推送。
6. 发布后检查本机真实安装版本（不是 link:）能启动并渲染。不要修改用户现有 profile 的安装来源来冒险，矩阵和挂载验证使用独立临时 profile。
```

## 英文版 · Update installed plugins

```text
Please update my DSH plugins to the latest stable releases and verify they actually work after the update. Change only the plugin versions; do not touch my settings, sessions, or the rest of my profile.

1. Report the running DSH version, my profile name, and the installed versions of dsh-cds-theme and dsh-system-fonts. Then check the latest stable versions on npm (not prereleases) and confirm matching GitHub Releases exist.
2. Always install pinned versions from the official registry:
   dsh plugin --profile <profile> add dsh-cds-theme@<version> --registry=https://registry.npmjs.org
   dsh plugin --profile <profile> add dsh-system-fonts@<version> --registry=https://registry.npmjs.org
   If a package is currently a local link: install, stop and tell me: make sure the source is committed and pushed or backed up before changing the install source.
3. Ask me to fully quit and reopen DSH after installing — a page refresh is not enough. After restarting, verify the plugin versions and enabled state, the Theme settings page, and General → More font settings (expanded and collapsed).
4. If DSH itself was just upgraded and I need real file line numbers in edit/write cards, read docs/compatibility-matrix.md and the latest docs/verification-*.md first (https://github.com/HwFee/HwFee-dsh/tree/master/docs) and confirm this app.asar build is supported. Never replace app.asar while DSH is running; after fully quitting, use the installed copy: node <profile>/node_modules/dsh-cds-theme/host-patch/patch-asar.mjs status → apply (or node tools/patch-asar.mjs in a repo clone). Old session diff records are not backfilled; create a new edit/write to verify. apply_patch is currently outside this patch's scope.
5. If anything breaks, report the DSH version, both plugin versions, profile and exact symptoms, and roll the plugins back to their previous pinned versions. Do not guess-edit the host app.asar, and never write npm tokens to disk.
```

## 相关文档

- 安装、层判定、挂载验证与失败动作：[install-plugins.md](install-plugins.md)
- 0.4.1-alpha.1 兼容矩阵与补丁状态：[compatibility-matrix.md](compatibility-matrix.md)
- 发布固定顺序：[../market/SUBMISSION-FLOW.md](../market/SUBMISSION-FLOW.md)
- 宿主补丁索引：[../patches/README.md](../patches/README.md)
