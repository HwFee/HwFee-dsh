# patches — host-archive changes

These are the changes this repository needs **inside the installed DeepSeek Harness** (`resources/app.asar`), which no plugin can make at runtime. Each one is a unified diff for review and a registered variant in [`../tools/patch-asar.mjs`](../tools/patch-asar.mjs), which is what actually applies it (an asar member is not a git worktree, so `git apply` is not what runs).

| File | Member | Purpose | Fragility |
|---|---|---|---|
| [`dsh-tool-fs-hunk-lines.patch`](dsh-tool-fs-hunk-lines.patch) | `@deepseek-ai/dsh-tool-fs/lib/index.js` + `@deepseek-ai/dsh-client-ui-tool/lib/client.js` | Carry each hunk's `oldStart`/`newStart` into persisted `meta.diffs`, so the edit card can print real file lines instead of counting from 1 | low: readable, tab-indented, unminified |
| [`dsh-diff-start-attrs.patch`](dsh-diff-start-attrs.patch) | `@deepseek-ai/dsh-client-ui-primitives/lib/client.js` (0.4.1-alpha.1); earlier builds used `dsh-web-frontend/dist/assets/index-*.js` | Publish that start line onto the DOM, for the host's own diff card | high: exact anchors in build output; unknown builds are skipped |

## One file, several builds

The readable tool-fs and ui-tool anchors are byte-identical on `0.2.1-rc.2`, `0.2.1-rc.5`, `0.2.2-rc.5` and `0.4.1-alpha.1`, so one diff covers all four. The 0.4.1 build is recognised explicitly by the registered variant, not by guessing from a version range.

The DiffBlock row builder has moved twice. Up to 0.2.2-rc.5 it lived inside `dsh-web-frontend/dist/assets/index-*.js`, with rc.5 renaming both the asset (`index-CN7NIWNw.js` → `index-BXV-oxvX.js`) and every minified helper (`X_`→`Q_`, `gF`→`xF`, `yF`→`bF`, `de`→`he`, `Nn`→`Pn`). In 0.4.1-alpha.1 it is exported by `@deepseek-ai/dsh-client-ui-primitives/lib/client.js` and is no longer in the web-frontend asset. All variants live in `tools/patch-asar.mjs`; selection is by exact path plus exact anchor evidence. An unregistered build is reported as unavailable and never rewritten by a loose pattern — a wrong line number is worse than a skipped patch. The `.patch` file records the current 0.4.1-alpha.1 primitives text for review.

## Usage

```sh
node tools/patch-asar.mjs status                     # which patches are installed, and for which build
node tools/patch-asar.mjs apply --dry-run --out x.asar
node tools/patch-asar.mjs apply                      # needs DSH fully closed; writes app.asar.bak-<epoch>
node tools/patch-asar.mjs revert                     # restores the newest backup
node --test tools/test-patch-asar.mjs                # variant selection, edit post-conditions, repack
```

A real `apply` stages next to the archive and renames, because Windows holds `app.asar` open while DSH runs; the dry run prints the same plan without touching the installation. `npm run test:tools` runs the test file.

**Every DSH update replaces `app.asar` and takes these patches with it.** Re-run `status` after an update, then `apply`.

## Removed

`cds-theme-katex-fonts.patch` was deleted with the 0.1.10 release. It recorded the 0.1.9 fix — appending `:not(.katex):not(.katex *)` to the conversation font rule — which fixed math but raised that rule's specificity until it overrode code-token fonts. 0.1.10 replaced the whole approach with a container-only rule (see `plugins/cds-theme/client/src/styles.js`). The old patch is in git history at commit `04ecc7e`; keeping it here would have described a selector the source no longer contains.
