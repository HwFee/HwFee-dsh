# Publish record

Written by `market/publish-pending.ps1` on 2026-12-31 17:47 local time.

Each Release asset must match the row for its version: `AGENTS.md` requires the
asset shasum to equal npm `dist.shasum`. SHA-1 is what npm reports as
`dist.shasum`; SHA-256 is what GitHub prints as the asset digest.

These hashes describe the tarball the script packed and then published by path,
so they are the uploaded bytes — not a re-pack of the directory afterwards.

| Package | Version | Tarball | KB | SHA-1 = npm dist.shasum | SHA-256 | npm integrity |
|---|---|---|---|---|---|---|
| `dsh-cds-theme` | 0.1.12 | `dsh-cds-theme-0.1.12.tgz` | 3228.2 | `2bb200ea637bb320b8c8e35de30db288036ddb35` | `734aa1f07cb1f86cb939bce489fa506bf34a676237aba5649c8cfa5c1316c3fa` | `sha512-e2KQGTWS3x38iF1/kCgJHDTRcwUUZVxmX+N0kDyZEtR4A23RrqBMYj5OlFF9/2d79DqXgxGs7Cy8ehC6c2Ayrw==` |
| `dsh-system-fonts` | 0.1.4 | `dsh-system-fonts-0.1.4.tgz` | 42.9 | `f8c21da8367d345dbc4f7c6d37a0647e92d63a1c` | `609a63def59bb87f5e815335e6439265378f3bdcf71b1892c2d3fe44009ad41e` | `sha512-8oLe3LghJpKMiUTPnR4Z6wM3REjr5SRB/5y0MN3XGedF7ZJx1U1P7LCQkll/3U+HKX7ViiYZ1cZRxjYaVLzjMA==` |
