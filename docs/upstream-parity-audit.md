# Upstream Parity Audit & Polyfill Retirement — DSH 0.3.0-rc.2

**Measured from the installed `app.asar`, 2026-12-15.** This is the source-of-truth
re-baseline for the two surviving plugins (see `portfolio-sunset.md`). All counts
below come from `docs/host-contract-baseline.json`, which
`node tools/host-contract.mjs --write docs/host-contract-baseline.json` extracts
from the running installation (`%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\app.asar`,
`dsh/package.json` → `0.3.0-rc.2`). Re-run the script after every DSH update.

> **2026-12-31 增量（DSH 0.4.1-alpha.1）。** 新基线已写入 `host-contract-baseline.json`：
> primitives 值导出 123 / runtime 374、设计令牌 482、`data-*` 字面量 690、Slot 151。
> 本次相关变化：`conversation.hero.headline` 新增为官方 HOC slot，主题已采用（旧 DOM 标记降为回退）；
> diff 起始行仍无官方 API，`FileDiff` 仅三键，行号数据补丁保留、渲染层补丁迁到
> `dsh-client-ui-primitives/lib/client.js`；字体三角色、无字体目录/枚举、字体组内部无 slot，
> system-fonts 的桥接与 DOM 合并保留；`SessionController.inspect` 被移除，长文本粘贴改读
> `sessionData.open(id, { mode: 'read' })`。`conversation.hero.frame` 可承载背板但仍待迁移。
> 详细证据、测试与遗留项见 [`verification-0.4.1-alpha.1.md`](verification-0.4.1-alpha.1.md)。

| Surface | Measured count | Where the extractor reads it |
|---|---:|---|
| DSH version | `0.3.0-rc.2` | `dsh/package.json` |
| Design tokens declared by the host theme | 480 (`--dsw-*` 453, `--dsh-*` 11, …) | `dsh-client-ui-theme/src/styles/*.css` |
| `data-*` literals in host client UI source | 646 | `dsh-client-ui-*/src/**/*.{ts,tsx}` |
| SlotMap slot keys declared by host client UI packages | 140 | `dsh-client-ui-*/src/**/*.ts(x)` — `'name': { kind: … }` |
| `@deepseek-ai/dsh-client-ui-primitives` value exports | 117 source index names / 356 runtime `exports.*` | `src/client/index.ts`, `lib/client.js` |
| — type-only exports | 101 | `src/client/index.ts` |

## 1. Contribution points (host slots)

`@deepseek-ai/dsh-client-ui-slots` is the contribution-point registry. A host
package declares a SlotMap key; a client plugin registers into it with
`ctx.slots.inject(key, () => ctx.slots.register(…))`. The full 140-key list is in
the baseline `slots` array. The slots cds-theme and system-fonts rely on:

| Slot | Used for | Note in 0.3.0-rc.2 |
|---|---|---|
| `settings.general.item` | the legacy default-Preferences group; theme's master switch | retained: "The default Preferences group retains language, appearance, fonts, and additive `settings.general.item` contributions" (ui-settings-general README:53-66) |
| `settings.section` / `settings.section.icon` | cds-theme's own 「外观」 settings page + its nav icon | unchanged |
| `settings.general.group` (new) | a group with shared heading + card, own child item slot | new in 0.2.3-alpha.2 (`general-settings-group-slots` guide); a custom group is the official extension point for a whole group |
| `settings.general.group.display.item` etc. (new) | host-owned rows moved out of `settings.general.item` | only relevant as a warning: do not assume a built-in row is in `settings.general.item` |
| `tool.call.toolview` | cds-theme's keyed tool-card views | unchanged; keyed elections by `key` |
| `conversation.input.dock`, `conversation.hero.*` | anchors used by cds-theme's structural markers | — |

**0.3.0-rc.2 DOM-shape contract (two changes that silently invalidate old selectors):**

- **List item roots** — every list-slot winner is now wrapped in its own
  `[data-slot-item]`, `display: contents`, no box (`dsh-client-ui-renderer/src/client/scoped-slots.tsx:1560`;
  `docs/subsystems/slots.md:95`). `outlet > *` is no longer the row; the row is
  `outlet > [data-slot-item] > *`. cds-theme's settings hairlines and the
  theme-mode hider, and system-fonts' row merger, all needed the extra level.
  `[data-slot-item]:empty` marks a null winner (do not paint its hairline).
- **Factory content roots** — factories/local components gain
  `[data-slot-factory="Name"]` / `[data-slot-factory-children="Name:slot"]`
  wrappers (`scoped-slots.tsx:1083,918`); direct-child selectors through a
  Factory must account for the root.

## 2. Design tokens

The 480-token table is the `designTokens` array in the baseline. It is read from
the host theme's own stylesheets (`dsh-client-ui-theme/src/styles/design-platform.css`,
`gradient-shadow-text.css`, `base.css`, …), not from the plugin's guesses.

The host theme still provides the bulk of `--dsw-alias-*` (141), `--dsw-font-*`
(182), `--dsw-static-*` (82), `--dsw-specific-*` (22), radius/shadow/elevation
families. Tokens the old theme referenced that no longer exist in 0.3.0-rc.2:

| Gone token | Used by cds-theme at | Replacement / action |
|---|---|---|
| `--dsw-font-xxs-11` | `tool-chrome-styles.js:86` | renamed by host to `--dsw-font-xxxs-11`; reference updated |
| `--dsw-alias-state-error-tertiary` | `tokens.js:419` override | host only ships `-error-primary/secondary`; dead override deleted |
| `--dsw-specific-sidebar-nav-item-hover` | `tokens.js:444` override | host only ships active/active-accent; dead override deleted |
| `--dsh-chat-turn-gap` | `styles.js:523` | host replaced per-row `--dsh-chat-flow-gap` (non-inheriting @property); dead rule deleted rather than overfitting the new per-row grid |

This is the "semantic token fix": a token rename must move to the new semantic
name; a token whose host concept is gone is deleted, never left as a phantom
override that looks live and does nothing.

## 3. `data-*` hooks — the 0.3.0-rc.2 additions that retire polyfills

The baseline `dataAttributes` holds all 646 literals. The new, useful ones are:

| Hook | Declared at | What it enables |
|---|---|---|
| `data-read` | `dsh-client-ui-primitives/src/client/ReadBlock.tsx:131` | the native read card root — **no more DOM stamping** |
| `data-diff` | `dsh-client-ui-primitives/src/client/DiffBlock.tsx:201` | the native diff card root — **no more DOM stamping** |
| `data-terminal` (with `data-terminal-banner/state-label/prompt/output`) | `TerminalBlock.tsx:235,239,241,255,272` | terminal card hooks |
| `data-search` | `SearchBlock.tsx:244` | search card root |
| `data-web="search"|"fetch"` | `WebBlock.tsx:156,179` | web card roots |
| `data-program-call` | `dsh-client-ui-tool/.../ProgramCallRow.tsx:99` | program call rows |
| `data-slot-item` | `dsh-client-ui-renderer/src/client/scoped-slots.tsx:1560` | list-slot item root (see §1) |
| `data-slot-factory` / `data-slot-factory-children` | `scoped-slots.tsx:1083,918` | Factory roots |
| `data-chat-aside` etc. | `dsh-client-ui-chat` | chat side data hooks |

### Polyfill retired: `varianthooks.js`

Old code (`plugins/cds-theme/client/src/varianthooks.js`) walked every
`[data-code-wrap]` after a MutationObserver and wrote our own `data-read` /
`data-diff` attributes, because a probe on the old host found 0 of each. In
0.3.0-rc.2 `ReadBlock` and `DiffBlock` render those attributes themselves
(above), so the stamp is a duplicate that would fight the host on re-render.
**Deleted:** the whole module, its import in `lifecycle.js`, its lifecycle
effect (`dsh-cds-theme: payload card variant hooks`) — 70 lines gone. Its
contract is now kept by `test/host-contract.test.mjs`.

## 4. `@deepseek-ai/dsh-client-ui-primitives` export table (0.3.0-rc.2)

Read from `dsh-client-ui-primitives/src/client/index.ts` (117 value names) and
`lib/client.js` (356 runtime `exports.*`, including all icon re-exports). Full
arrays: `docs/host-contract-baseline.json → primitives`. The 117 value exports:

```
AnimatedRows, BrandWordmark, Button, CODE_HIGHLIGHT_EXTENSIONS, Checkbox, CodeBlock,
CommandText, ConnectionIndicator, DEFAULT_DIFF_MAX_LINES, DEFAULT_READ_MAX_LINES,
DEFAULT_SEARCH_MAX_LINES, DEFAULT_TERMINAL_MAX_LINES, DOCUMENT_ZOOM, DetailDocument,
DiffBlock, DisclosureRow, DraggableImage, DropZone, FISH_LOGO_PATH, FISH_LOGO_VIEWBOX,
FenceCodeBlock, FenceMathBlock, FileTypeIcon, FishLogo, GuideArtworkBrowser,
GuideArtworkFiles, HoverCard, HoverCardGroup, ImageLightbox, InlineEditor, Input,
InspectButton, JsonBlock, JsonTree, LinkIconMedium, LinkIconRegular, MENU_TRANSITION_MS,
MarkdownDelegateProvider, MarkdownText, MarqueeText, Menu, MenuGroup, MenuItemButton,
MenuSurface, Modal, PathLabel, PermissionIconAutoReviewMedium, …
Pill, PluginArtworkDefault, PluginArtworkLoop, PluginArtworkSearch, PluginArtworkSubagent,
PluginArtworkTerminal, QuotePreview, ReadBlock, ReferenceChip, ReferenceIconMedium,
ReferenceIconRegular, RiskConfirmation, SearchBlock, SegmentedControl, SegmentedTabs,
SettingsForm, SettingsFormModel, SettingsSecretField, SettingsValueField, ShortcutKeys,
StateDot, Switch, Tag, TerminalBlock, TextShimmer, Toast, Tooltip, UserMessageBubble,
UserTextRun, WebBlock, ZoomControls, classifyFileType, classifyLinkPath, closeTopModal,
detailDocumentState, diffTotals, extractMarkdownPlainText, fileExtension, fileSizeText,
focusWithoutRing, formatQuoteText, isBehindModal, isDarwinDesktop, isMobileDevice,
languageForPath, modalSelector, observeComposition, observeStickyMenuGroups,
pointerModality, relativeTime, settingsNumberField, settingsTextField,
useAnchoredMaxHeight, useClipboardCopy, useCodeHighlighter, useDetailDocumentLabels,
useDismissOnOutsidePointer, useHoverMarquee, useMarkdownDelegate, useModalLayer,
usePointerGrace, useRowDragPreview, writeClipboard
```

**Controls the convergence uses (feature-detected at runtime, never imported as a
hard module dependency):**

| Primitive | Export at | cds-theme use |
|---|---|---|
| `Switch` | `src/client/index.ts:33` — two-state toggle, 36×20, `checked`/`onChange`/`label` | `panel.js` ToggleRow replaces the hand-written `.dct-toggle` button; `.dct-toggle` / `.dct-toggle-thumb` CSS deleted; fallback bare `role="switch"` button only when the export is missing |
| `Input`, `Menu`, `MenuItemButton` | `index.ts:37,39` | system-fonts already uses these; the feature check is the `uiReady` guard in `lifecycle.js:250` |
| `Checkbox`, `SegmentedControl`, `SegmentedTabs`, `Button` | `index.ts:36,34,27,20` | available; noted for future convergence (see "Not taken" below) |

`Switch` probe contract: `typeof primitives.Switch === 'function'`; a missing
export falls back to a plain button without inventing a second styled copy.
`SegmentedControl` needs a `id`/`value`/`options`/`onChange`/`label` seating;
its tablist requires a controlled panel id. Deferred: it changes cds-theme's
deliberate cube look without a 1:1 visual match.

## 5. Triage table — what was retired, migrated, or kept

| Capability in the plugin | Host 0.3.0-rc.2 truth | Verdict |
|---|---|---|
| `data-read` / `data-diff` card hooks | **native** (`ReadBlock.tsx:131`, `DiffBlock.tsx:201`) | **retire** `varianthooks.js` DOM stamp and its lifecycle effect |
| settings list DOM root | **native `[data-slot-item]` wrapper** (renderer:1560) | **migrate** selectors (`styles.js`) and `merge.js` unwrap; add contract test |
| CSS-module class names | **renamed** `_<local>_<hash>` → `<hash>_<local>` (0.2.2-rc.2 client-module-metadata guide) | **migrate** class-substring selectors to local-name ends (`[class*="_line"]` etc.); update tests |
| settings row switch | **native primitive export `Switch`** | **converge**: use `primitives.Switch`; delete `.dct-toggle` CSS; feature-detect |
| font family settings | host only has 3-role text `FontFamilyRow` text inputs; no system-font catalogue, no enumeration API | **no native equivalent** — keep system-fonts picker |
| system-fonts row merge into host font group | no official slot inside the built-in group; the new `settings.general.group` makes a *new* group, it cannot seat inside the host's own collapsible group | **keep DOM merge**, now unwraps `[data-slot-item]` and refuses (degrades) on any unknown shape |
| diff hunk start line numbers | `FileDiff` has only `path/oldText/newText` (`dsh-tools/src/presentation.ts:34-40`); no `oldStart/newStart` anywhere in host client source | **still missing** — keep `diffnumbers.js` + asar patches; run `node tools/patch-asar.mjs status` (zero installed → "diff cards number rows 1..n") |
| `--dsw-font-xxs-11` | renamed to `--dsw-font-xxxs-11` | semantic token fix |
| dead tokens (`state-error-tertiary`, `sidebar-nav-item-hover`, `chat-turn-gap`) | host no longer declares/consumes them | delete dead override/rule; do not fake |

## 6. Verification

- `node tools/host-contract.mjs --write docs/host-contract-baseline.json` — refreshed baseline.
- `plugins/cds-theme/test/host-contract.test.mjs`, `plugins/system-fonts/test/host-contract.test.mjs` — contract tests (in both `npm test` chains).
- `npm test` in both plugins, `node tools/audit.mjs`, `node tools/preflight.mjs` — see `docs/handoff.md` for the current run record.
