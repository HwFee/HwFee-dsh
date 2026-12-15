#!/usr/bin/env node
/**
 * Host contract extractor for the installed DeepSeek Harness app.asar.
 *
 * Reads the facts the two surviving plugins depend on — and never guesses:
 *   - the DSH version inside the archive's own dsh/package.json;
 *   - the `@deepseek-ai/dsh-client-ui-primitives` export table (the public
 *     `src/client/index.ts` surface plus the runtime `exports.*` of lib/client.js);
 *   - every `--dsw-*` design token declared by the host theme stylesheets;
 *   - every `data-*` literal that appears in host client UI sources;
 *   - every SlotMap slot key declared by host client UI packages.
 *
 * Usage:
 *   node tools/host-contract.mjs [--asar <path>] [--write docs/host-contract-baseline.json]
 *
 * The baseline is deliberately a plain JSON file so the contract tests can read
 * it without the app installed. `--write` is the explicit refresh action; a
 * normal run only prints the counts.
 */

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export const DEFAULT_ASAR = process.env.DSH_APP_ASAR
  ?? join(process.env.LOCALAPPDATA ?? '', 'Programs', 'DeepSeek Harness', 'resources', 'app.asar')

/** Read the asar header and return { header, dataStart }. */
export function readAsarHeader(asarPath) {
  const fd = readFileSync(asarPath)
  const headerSize = fd.readUInt32LE(12)
  const header = JSON.parse(fd.subarray(16, 16 + headerSize).toString('utf8'))
  // The Pickle prefix is 4 bytes (payload size) + 4 bytes (json length);
  // data starts at 8 + the payload-size field, not at 16 + headerSize
  // (the header is padded to 4 bytes; see tools/extract-asar.mjs).
  const dataStart = 8 + fd.readUInt32LE(4)
  return { buffer: fd, header, dataStart }
}

/** Return string content of one asar member, or null when absent. */
export function readMember(asar, memberPath) {
  const found = indexMembers(asar).get(memberPath)
  if (found === undefined) return null
  return asar.buffer.subarray(found.offset, found.offset + found.size).toString('utf8')
}

/** path -> { offset, size } for every file member. */
export function indexMembers(asar) {
  const map = new Map()
  const walk = (o, p) => {
    for (const k of Object.keys(o.files || {})) {
      const f = o.files[k]
      const np = p ? p + '/' + k : k
      if (f.files) walk(f, np)
      else if (f.size !== undefined) map.set(np, { offset: asar.dataStart + Number(f.offset), size: Number(f.size) })
    }
  }
  walk(asar.header, '')
  return map
}

/** All members whose path starts with prefix. */
export function listMembers(asar, prefix) {
  const out = []
  const walk = (o, p) => {
    for (const k of Object.keys(o.files || {})) {
      const f = o.files[k]
      const np = p ? p + '/' + k : k
      if (f.files) walk(f, np)
      else if (np.startsWith(prefix)) out.push(np)
    }
  }
  walk(asar.header, '')
  return out.sort()
}

/** Parse the runtime export names from a compiled client module. */
function runtimeExports(text) {
  const set = new Set()
  for (const m of text.matchAll(/exports\.([A-Za-z_$][\w$]*)\s*=/g)) set.add(m[1])
  return [...set].sort()
}

/** Parse the names of a `src/client/index.ts` export table (values and types). */
function sourceExports(text) {
  const values = new Set()
  const types = new Set()
  // Multiline export blocks: export { a, b } from '...' / export type { ... }
  for (const m of text.matchAll(/export\s+(type\s+)?\{([\s\S]*?)\}\s+from\s+['"][^'"]+['"]/g)) {
    const target = m[1] ? types : values
    for (const part of m[2].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop().trim()
      if (/^[A-Za-z_$][\w$]*$/.test(name)) target.add(name)
    }
  }
  for (const m of text.matchAll(/export\s+type\s+\{([^}]+)\}/g)) {
    for (const p of m[1].split(',')) { const n = p.trim(); if (n) types.add(n) }
  }
  return { values: [...values].sort(), types: [...types].sort() }
}

/** Design tokens: custom prop names DECLARED by host theme stylesheets. */
function designTokens(themeCssText) {
  const set = new Set()
  for (const m of themeCssText.matchAll(/(?:^|[;{]\s*|\n\s*)(--[a-zA-Z0-9-]+)\s*:/g)) set.add(m[1])
  return [...set].sort()
}

/** Every literal data-* token that appears in host client UI source. */
function dataAttributes(text) {
  const set = new Set()
  for (const m of text.matchAll(/data-[a-z][a-z0-9-]+/g)) set.add(m[0])
  return [...set].sort()
}

/** SlotMap keys declared by host client UI packages (`'name': { kind: ...`). */
function slotKeys(text) {
  const set = new Set()
  for (const m of text.matchAll(/^\s*'([A-Za-z0-9_.-]+)':\s*\{\s*kind:\s*'(?:single|list|keyed|chain|hoc)'/gm)) set.add(m[1])
  return [...set].sort()
}

export function readHostContract(asarPath = DEFAULT_ASAR) {
  if (!existsSync(asarPath)) throw new Error('app.asar not found: ' + asarPath)
  const asar = readAsarHeader(asarPath)
  const index = indexMembers(asar)
  const text = (p) => { const f = index.get(p); return f === undefined ? '' : asar.buffer.subarray(f.offset, f.offset + f.size).toString('utf8') }
  const dshPackage = JSON.parse(text('dsh/package.json') || '{}')
  const primitivesPkg = JSON.parse(text('dsh/node_modules/@deepseek-ai/dsh-client-ui-primitives/package.json') || '{}')
  const primitivesSrc = text('dsh/node_modules/@deepseek-ai/dsh-client-ui-primitives/src/client/index.ts')
  const primitivesLib = text('dsh/node_modules/@deepseek-ai/dsh-client-ui-primitives/lib/client.js')
  const srcExports = sourceExports(primitivesSrc)

  const uiPrefix = 'dsh/node_modules/@deepseek-ai/'
  const files = listMembers(asar, uiPrefix).filter((p) => /\/src\/.*\.(ts|tsx|css)$/.test(p))

  let tokensText = ''
  let dataText = ''
  let slotText = ''
  for (const file of files) {
    const s = text(file)
    if (file.includes('dsh-client-ui-theme/src/styles/')) tokensText += '\n' + s
    if (file.includes('dsh-client-ui-')) {
      dataText += '\n' + s
      slotText += '\n' + s
    }
  }

  const contract = {
    generatedFrom: {
      app: 'DeepSeek Harness Desktop',
      version: dshPackage.version ?? null,
      package: dshPackage.name ?? null,
    },
    primitives: {
      package: primitivesPkg.name ?? null,
      version: primitivesPkg.version ?? null,
      valueExports: srcExports.values,
      typeExports: srcExports.types,
      runtimeExports: runtimeExports(primitivesLib),
    },
    designTokens: designTokens(tokensText),
    dataAttributes: dataAttributes(dataText),
    slots: slotKeys(slotText),
    digests: {
      primitivesIndex: createHash('sha256').update(primitivesSrc).digest('hex'),
    },
  }
  return contract
}

function main() {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--asar')
  const asarPath = i >= 0 ? argv[i + 1] : DEFAULT_ASAR
  const w = argv.indexOf('--write')
  const contract = readHostContract(asarPath)
  console.log('DSH ' + contract.generatedFrom.version)
  console.log('primitives value exports:', contract.primitives.valueExports.length,
    '(runtime', contract.primitives.runtimeExports.length + ')')
  console.log('design tokens:', contract.designTokens.length)
  console.log('data-* literals:', contract.dataAttributes.length)
  console.log('slots:', contract.slots.length)
  if (w >= 0) {
    const out = argv[w + 1] ?? join(ROOT, 'docs', 'host-contract-baseline.json')
    writeFileSync(out, JSON.stringify(contract, null, 2) + '\n', 'utf8')
    console.log('wrote ' + out)
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === join(process.argv[1])
if (isMain) main()
