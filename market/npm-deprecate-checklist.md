# npm deprecate 待确认清单 · Portfolio Sunset

**状态：等待用户确认；一条都没有执行。** 本文件只是清单，不是操作记录。
2026-12-15 从 `https://registry.npmjs.org` 只读查到的版本如下（`npm view … versions`）。

范围：Portfolio Sunset 中被裁掉的 5 个插件里，**已发布到 npm 的 4 个包**。
`@hwfee/dsh-context-rail` 未发布（npm 404），没有 npm 动作。

| # | 包 | 现有版本 | latest | 拟 deprecate 范围 | 拟用消息（deprecated 字段） | 待执行命令 | 确认 |
|---|---|---|---|---|---|---|---:|
| 1 | `@hwfee/dsh-usage-stats` | 0.0.0-stage, 0.1.0, 0.1.1, 0.1.2, 0.1.3, 0.1.4, 0.1.5 | 0.1.5 | all（不写范围） | `Retired 2026-12-15 (Portfolio Sunset): no longer maintained; please uninstall.` | `npm deprecate "@hwfee/dsh-usage-stats" "Retired 2026-12-15 (Portfolio Sunset): no longer maintained; please uninstall." --registry=https://registry.npmjs.org` | [ ] |
| 2 | `@hwfee/dsh-genui` | 0.0.0-stage, 0.1.0, 0.1.1, 0.1.2 | 0.1.2 | all | 同上（可替换包名） | `npm deprecate "@hwfee/dsh-genui" "Retired 2026-12-15 (Portfolio Sunset): no longer maintained; please uninstall." --registry=https://registry.npmjs.org` | [ ] |
| 3 | `@hwfee/dsh-git-bash` | 0.0.0-stage, 0.1.0, 0.1.1, 0.1.2 | 0.1.2 | all | 同上 | `npm deprecate "@hwfee/dsh-git-bash" "Retired 2026-12-15 (Portfolio Sunset): no longer maintained; please uninstall." --registry=https://registry.npmjs.org` | [ ] |
| 4 | `@hwfee/dsh-predict` | 0.0.0-stage, 0.1.0, 0.1.1, 0.1.2 | 0.1.2 | all | 同上 | `npm deprecate "@hwfee/dsh-predict" "Retired 2026-12-15 (Portfolio Sunset): no longer maintained; please uninstall." --registry=https://registry.npmjs.org` | [ ] |

操作原则（确认后由用户执行，不由本次自动做）：

1. 每包先执行对应 `npm deprecate … --registry=https://registry.npmjs.org`。
2. 验证：`npm view <包名> deprecated --registry=https://registry.npmjs.org` 应返回刚写入的消息；
   `npm view <包名> versions` 的版本列表不应变（deprecate 不删版本）。
3. 不回滚、不 `npm unpublish`。若误写，npm 允许用新的 deprecate 消息覆盖（并非本次计划）。
4. 只处理表内 4 个包：`dsh-cds-theme`、`dsh-system-fonts` 是保留组合，绝不在列。
