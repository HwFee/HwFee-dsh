**English** | [简体中文](README-zh.md)

# HwFee-dsh

Two plugins for **DeepSeek Harness (DSH)**: a Claude Design System theme, and system-font settings.

| Package | What it does | Install as |
|---|---|---|
| [`dsh-cds-theme`](https://www.npmjs.com/package/dsh-cds-theme) | Replaces the host's look: palette, typography, radii, shadows, and component styling for code blocks, tables and tool cards | `dsh-cds-theme` |
| [`dsh-system-fonts`](https://www.npmjs.com/package/dsh-system-fonts) | Font pickers for content, code, terminal and interface, plus inline-code and interface sizes, line height and tracking | `dsh-system-fonts` |

Each plugin is a separate package with its own manifest, prebuilt client bundle and test suite. Install one or both; disabling either restores the host.

> **Portfolio Sunset (2026-12-15)**: the other five plugins — context-rail, genui, git-bash, predict and usage-stats — are retired and removed from this repository. See [`docs/portfolio-sunset.md`](docs/portfolio-sunset.md); the npm deprecate list awaits the owner's confirmation.

## What each plugin does

### `dsh-cds-theme` — Claude-style theme

Design tokens through the host's `overrideTokens` path, plus component rules layered on stable `data-*` hooks rather than the host's hashed class names.

- **Component work**: serif display greeting on the blank page; framed Markdown tables with tinted headers and tabular numerals; code blocks that follow the palette; a unified single-card layout for tool calls; theme-rendered diff and write cards.
- **A 「主题定制 / Theme」 settings page** beside General: light/dark/system, four accents, surface warmth, radius scale, shadow intensity, component-polish toggle, CJK font priority, long-paste-to-file, and an ASCII ocean on the blank page.
- **Code blocks wrap by default**.

![A Python code block under the theme](assets/screenshot-code.png)

![Settings → Theme](assets/screenshot-settings-theme.png)

Limit: the theme targets specific host hooks and slots; a host change to those hooks can leave a component rule matching nothing until the plugin is updated. "Component polish" can be turned off to fall back to token-only theming.

Full settings list and implementation notes: [`plugins/cds-theme/README.md`](plugins/cds-theme/README.md).

### `dsh-system-fonts` — fonts and spacing

- **Four font slots**: content, code, terminal, and an interface family that follows the body until you set it.
- **Two pixel steppers**: interface size (10–20px) and inline-code size (10–20px).
- **Line height and tracking sliders**, applied live.
- **Windows font discovery** merges GDI families, the registry and per-file OpenType names.

![General → Fonts expanded](assets/screenshot-settings-fonts.png)

Limit: it changes family and spacing only — no `font-weight`, no colour.

Row order and font discovery: [`plugins/system-fonts/README.md`](plugins/system-fonts/README.md).

## Install

Both at once, with the version resolved from the official registry:

```powershell
pwsh market/install-all.ps1 -Profile desktop
```

Agent runbook (install, layer check, mount verification, failure actions): [`docs/install-plugins.md`](docs/install-plugins.md).

Or from a terminal, one command per plugin:

```bash
dsh plugin --profile desktop add dsh-cds-theme@0.1.12 --registry=https://registry.npmjs.org
dsh plugin --profile desktop add dsh-system-fonts@0.1.4 --registry=https://registry.npmjs.org
```

Or paste the same package name into **Settings → Plugins → Add Plugin**.

**Quit and restart DSH after adding or removing a plugin.** Bundles load when the app starts; a page refresh is not enough. Remove with the same command and `remove`.

### Updating plugins

When plugins are already installed, paste the prompt from [`docs/update-prompt.md`](docs/update-prompt.md) into your agent: it checks the latest stable versions on npm, installs them pinned, asks you to fully restart DSH, and verifies the settings pages and host-patch state. Manual updates repeat the pinned `add <package>@<version>` commands above and then restart DSH.

### Without an npm account: GitHub Releases

Every package also ships as a `.tgz` asset on [Releases](https://github.com/HwFee/HwFee-dsh/releases), one tag per package because the two version independently:

| | |
|---|---|
| Tag | `<plugin>-v<version>`, e.g. `cds-theme-v<version>` |
| Asset name | the `npm pack` filename, e.g. `dsh-cds-theme-<version>.tgz` |
| Install | `dsh plugin --profile desktop add <asset URL or local .tgz path>` |

### From source

Prebuilt `client/client.js` bundles are committed, so a clone can be linked directly:

```bash
git clone https://github.com/HwFee/HwFee-dsh.git
cd HwFee-dsh/plugins/cds-theme
npm ci && npm run build
dsh plugin --profile desktop add link:.
```

### If a version is missing

Only the official npm registry and GitHub Release tarballs are supported install channels. Pin the version:

```bash
dsh plugin --profile desktop add dsh-cds-theme@<version> --registry=https://registry.npmjs.org
```

An unpinned `dsh plugin add <name>` can land on the previous version: pnpm resolves `latest` from local state. `market/install-all.ps1` avoids that by asking npm for the version and installing `name@version`.

`dsh-cds-theme@0.1.9` is marked deprecated on npm: it breaks code and math fonts. Install 0.1.10 or newer (current: 0.1.12).

## Fonts and licensing

The theme carries two kinds of font faces, with different licence terms:

| | |
|---|---|
| Inlined as `data:font/woff2` | **2** — subsetted Source Han Sans / Serif (Noto), SIL OFL |
| The six Anthropic faces (Sans / Serif / Mono × Roman / Italic) | commercial, **no redistribution licence**: declared as `local()` only, **zero bytes shipped** |
| Those six source files | removed from git tracking and blocked by `.gitignore`; a fresh clone does not contain them |

Details and the re-check commands are in [`market/PUBLISHING.md`](market/PUBLISHING.md).

## Repository layout

```text
HwFee-dsh/
├── plugins/
│   ├── cds-theme/        # theme tokens + component rules
│   └── system-fonts/     # font family and spacing rows
├── assets/               # screenshots used by these READMEs
├── market/               # market index, catalog entries, publish scripts
├── docs/                 # evidence docs (specs, host hooks, audits)
├── patches/              # optional host patches
└── tools/audit.mjs       # repo-wide static audit
```

```bash
npm run build         # rebuild every plugin from the repository root
npm test              # run every plugin's freshness, manifest and behaviour checks
npm run audit         # unsafe DOM, observer lifecycle, token pairs and font assets
npm run verify        # theme-specific checks
```

Maintainer rules, including why a rebuilt bundle needs a full app restart rather than a refresh, are in [AGENTS.md](AGENTS.md).
