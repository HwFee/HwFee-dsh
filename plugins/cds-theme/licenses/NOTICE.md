# Third-party notices

## ASCII ocean

The ocean rendering code includes modified files from
[stackedlol/ascii-sharks](https://github.com/stackedlol/ascii-sharks), commit
`c521e24` (2026-10-19). The upstream repository has no licence file as checked
on 2026-10-24. The MIT licence of this plugin does not grant rights to that
upstream code. Integration details and modifications are recorded in
`client/src/sharks/README.md` in the source repository.

## Bundled fonts

`dsh-cds-theme` inlines exactly three font faces into `client/client.js` as
`data:font/woff2;base64,…` strings. Two are subset from Noto CJK faces (the sans
also carries a custom `avar` axis remap); the third is Geist Mono's latin subset,
variable `wght` 100–900, shipped only for the ASCII ocean canvas — the monospace
the upstream ocean demo pins on its canvas. Every string quoted below was read out
of the shipped `.woff2` files' own `name` table, not copied from a catalogue page.

## Reference implementations (MIT), consulted not vendored

This theme is a from-scratch implementation for DeepSeek Harness, written against
two MIT-licensed reference projects that were read for measurements and design
values. **No source file from either is included in this package**, and neither
project's licence is the licence of this plugin:

| Project | Copyright | Licence | What was taken |
|---|---|---|---|
| [`Nwflower/dsh-claude-style`](https://github.com/Nwflower/dsh-claude-style) | © 2026 Nwflower | MIT | The Claude-Desktop look this theme replicates: the segmented 「对话 / 轨迹」 pill geometry, the composer's control row, the assistant prose treatment (list gutter, marker ink tiers, link underline offset), and the two reference motion curves. Values were re-derived and expressed through this host's own tokens; no code, assets or the sodium engine were copied. |
| [`Caho1/open-claude-ui`](https://github.com/Caho1/open-claude-ui) | © 2026 Caho1 | MIT | The CDS specification behind the token map: palette values, the radius ladder, the elevation shadows and the reference typography matrix. Cited per-line in `docs/cds-spec.md`. |

Both licences require this notice to travel with substantial portions of the
work; this table is that notice. `dsh-claude-style` additionally ships a
`PolyForm Shield 1.0.0`-licensed Sodium rendering engine and proprietary
Anthropic typefaces — **neither is used, referenced or redistributed here**, and
this plugin likewise ships no Anthropic font bytes (see "Not covered by this
notice" below).

## What ships

| File in this repository | Family (name ID 1) | Version (name ID 5) | Size |
|---|---|---|---|
| `fonts/NotoSansSC-Shifted-VF.woff2` | `Noto Sans SC` | `Version 2.04;241114210130;non-release` | 1,804,444 B |
| `fonts/NotoSerifSC-Shifted-330.woff2` | `Noto Serif SC` | `Version 2.02;241114204558;non-release` | 1,280,632 B |
| `fonts/GeistMono.woff2` | `Geist Mono` | `Version 1.701` | 23,128 B |

All three are inlined into `client/client.js` as base64. Their `.woff2` sources stay
in `fonts/` because the build imports them; they are not packed as loose files.
Geist Mono's file is the latin subset served by Google Fonts
(`fonts.gstatic.com/s/geistmono/v6/…YFrcdmg.woff2`, U+0000–00FF plus the usual
punctuation/coverage additions), variable over `wght` 100–900.

## Copyright notices (name ID 0, verbatim)

Noto Sans SC:

> © 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'.

Noto Serif SC:

> © 2017-2023 Adobe (http://www.adobe.com/).

Geist Mono:

> Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font.git)

## Trademark statements (name ID 7, verbatim)

Noto Sans SC:

> Source is a trademark of Adobe in the United States and/or other countries.

Noto Serif SC:

> Noto is a trademark of Google Inc.

## Contributors (name ID 9 and 10, verbatim)

Noto Sans SC, ID 9:

> Ryoko NISHIZUKA 西塚涼子 (kana, bopomofo & ideographs); Paul D. Hunt (Latin,
> Greek & Cyrillic); Sandoll Communications 산돌커뮤니케이션, Soo-young JANG
> 장수영 & Joo-yeon KANG 강주연 (hangul elements, letters & syllables)

Noto Sans SC, ID 10:

> Dr. Ken Lunde (project architect, glyph set definition & overall production);
> Masataka HATTORI 服部正貴 (production & ideograph elements)

Noto Serif SC, ID 9:

> Ryoko NISHIZUKA 西塚涼子 (kana & ideographs); Frank Grießhammer (Latin, Greek &
> Cyrillic); Wenlong ZHANG 张文龙 (bopomofo); Sandoll Communications
> 산돌커뮤니케이션, Soohyun PARK 박수현, Yejin WE 위예진 & Donghoon HAN 한동훈
> (hangul elements, letters & syllables)

Noto Serif SC, ID 10:

> Dr. Ken Lunde (project architect, glyph set definition & overall production);
> Masataka HATTORI 服部正貴 (production & ideograph elements); Zachary Quinn
> Scheuren (variable font & overall production)

Manufacturer (name ID 8) is `Adobe` on both faces. Vendor URLs (name ID 11):
`http://www.adobe.com/type/` on both; the serif also carries
`https://fonts.google.com/noto`.

## Licence

Both faces carry this statement in their own `name` table (ID 13, verbatim):

> This Font Software is licensed under the SIL Open Font License, Version 1.1.
> This Font Software is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
> CONDITIONS OF ANY KIND, either express or implied. See the SIL Open Font
> License for the specific language, permissions and limitations governing your
> use of this Font Software.

Name ID 14 on both: `http://scripts.sil.org/OFL`.

The full licence text ships alongside this notice as
[`OFL-1.1.txt`](OFL-1.1.txt). It is the `LICENSE` file published with Noto CJK
(`raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/LICENSE`,
sha256 `6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2`,
byte-identical to the `Serif/LICENSE` file). OFL condition 2 requires the
copyright notice and the licence to travel with every copy — that is what this
directory is for.

## What this project changed (relevant to OFL condition 3)

Each shipped file is a **Modified Version** in the OFL sense. Measured from the
files themselves:

| | Sans | Serif |
|---|---|---|
| Format | WOFF2 | WOFF2 |
| `fvar` axes | 1 — `wght` min 100 / default 100 / max 900 | **absent** (static instance) |
| `avar` | present (axis remap) | **absent** |
| `OS/2` usWeightClass | 100 | 404 |
| Codepoints | 7,167 — 7,000 CJK URO ideographs, 95 ASCII, CJK/full-width punctuation | 7,072 — 7,000 CJK URO ideographs, CJK/full-width punctuation, **no ASCII** |

1. **Subset.** Coverage is reduced to the counts above. Glyph outlines of the
   retained glyphs are unchanged.
2. **Sans keeps its variable axis, with an `avar` remap added.** The user-space
   `wght` coordinate is remapped onto the design coordinate whose stem width
   matches Anthropic Sans at the same nominal CSS weight — e.g. CSS `400` maps
   to design `490`. `fvar` and the 100–900 range are otherwise untouched.
3. **Serif is a static instance** at design weight 404, which is what CSS weight
   330 resolves to after the same stem-width calibration. It has no `fvar` and
   no `avar`; the greeting is its only consumer and only uses that one weight.
4. **Format conversion** to WOFF2.
5. **Geist Mono is shipped unmodified** beyond Google Fonts' own latin
   subsetting: variable `wght` 100–900 (measured `fvar`), 264 glyphs, no
   `avar`, no Reserved Font Name in its copyright line. It is a Modified
   Version only in the OFL sense that a subset is a modification; outlines
   and axes are otherwise untouched, and the family name stays `Geist Mono`.

The Reserved Font Name in the Sans copyright line is **`Source`** — not `Noto`.
The shipped family names stay `Noto Sans SC` / `Noto Serif SC`, which is also
what the build's `@font-face` rules declare, and no shipped file is renamed to a
`Source`-derived name. If a future rebuild renames the families, condition 3
applies to `Source` and this notice must be revisited.

## Not covered by this notice

`plugins/cds-theme/fonts/Anthropic{Sans,Serif,Mono}-{Roman,Italic}-Web.woff2`
are commercial faces kept in the working tree for local calibration. They are
not inlined into the bundle, not listed in `files`, and this project holds no
redistribution grant for them. Nothing here grants any right to those files.
