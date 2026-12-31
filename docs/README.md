# docs — 证据文档索引

这个目录放的是**证据**，不是概述：每个数值、每个钩子、每个取舍都要能对回代码或实机。面向使用者的说明在根 `README.md`，面向维护者的规则在 `AGENTS.md`。

安装与发布的操作步骤不在本目录：装插件看 [`install-plugins.md`](install-plugins.md) 与 [`../market/SUBMISSION-FLOW.md`](../market/SUBMISSION-FLOW.md)。宿主归档补丁的索引在 [`../patches/README.md`](../patches/README.md)。

| 文件 | 记录什么 |
|---|---|
| [`host-hooks.md`](host-hooks.md) | 宿主暴露的稳定 `data-*` 钩子、插槽、令牌，以及哪些类名是盐化哈希不能选 |
| [`cds-spec.md`](cds-spec.md) | Claude Design System 的规格取证与逐项裁定（配色、排印、圆角、动效） |
| [`typography-cross-check.md`](typography-cross-check.md) | 排印令牌与宿主字阶的逐项对照 |
| [`tool-cards-diff.md`](tool-cards-diff.md) | 宿主 diff 卡片的 DOM、行号、展开器与主题自绘卡片的取舍 |
| [`tool-cards-read.md`](tool-cards-read.md) | read 卡片的行号来源与失败状态 |
| [`tool-cards-edit-write.md`](tool-cards-edit-write.md) | edit / write 卡片的投影数据与状态机 |
| [`tool-cards-shell.md`](tool-cards-shell.md) | shell 卡片的请求/输出结构 |
| [`tool-cards-bash-terminal.md`](tool-cards-bash-terminal.md) | Git Bash 与终端卡片的结构差异 |
| [`tool-cards-search-plan.md`](tool-cards-search-plan.md) | 搜索、计划、提问卡片的结构 |
| [`replication-toggles.md`](replication-toggles.md) | 组件复刻开关的边界与判定 |
| [`handoff.md`](handoff.md) | 当前状态交接：已发布版本、渠道、环境事实、遗留项 |
| [`install-plugins.md`](install-plugins.md) | Agent 执行手册：装/升级命令、层判定谓词、挂载验证、失败时唯一允许的动作 |
| [`update-prompt.md`](update-prompt.md) | 可复制的更新提示词：用户升级已装插件、维护者随 DSH 升级适配并发布 |
| [`upstream-parity-audit.md`](upstream-parity-audit.md) | DSH 0.3.0-rc.2 宿主真实 surface 的核验与 polyfill 退场台账（`host-contract-baseline.json` 的说明）；文首有 0.4.1-alpha.1 增量 |
| [`portfolio-sunset.md`](portfolio-sunset.md) | 组合裁剪与有序退市：删了什么、留了什么、npm deprecate 待确认清单 |
| [`verification-0.3.0-rc.2.md`](verification-0.3.0-rc.2.md) | 真实 0.3.0-rc.2 Web 客户端的 DOM 验收数据、截图与命令结果 |
| [`verification-0.4.1-alpha.1.md`](verification-0.4.1-alpha.1.md) | 0.4.1-alpha.1 适配：官方 hero slot 采用、行号补丁迁移、`SessionController.inspect` 移除修复、测试与截图 |
| [`compatibility-matrix.md`](compatibility-matrix.md) | 0.4.1-alpha.1 用户路径兼容矩阵、真实宿主契约测试、polyfill 台账与交付清单 |

`host-contract-baseline.json` 是 `node tools/host-contract.mjs --write` 从当前安装的
`app.asar` 生成的机器可读契约基线（design tokens / data-* hooks / slots / primitives 导出表）。
