/**
 * Contract baseline: what the installed host (DSH 0.4.1-alpha.1) really exposes.
 *
 * `docs/host-contract-baseline.json` is generated from the installed app.asar
 * by `tools/host-contract.mjs --write`; these tests keep the plugin honest about
 * the hooks it selects. They are deliberately static (no app needed) so a fresh
 * checkout can run them. Fail here when a selector starts naming something the
 * host never renders — the silent no-op class of bug.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const baseline = JSON.parse(readFileSync(join(here, '..', '..', '..', 'docs', 'host-contract-baseline.json'), 'utf8'))
const srcDir = join(here, '..', 'client', 'src')
const sources = readdirSync(srcDir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(srcDir, f), 'utf8')).join('\n')
const code = sources.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')

/** Every `[data-*...` selector literal in the shipped source, comments removed. */
function selectorDataTokens(text) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')
  return [...new Set([...clean.matchAll(/\[(data-[a-z0-9-]+)(?=[=\]~^$*])/g)].map((m) => m[1]))].sort()
}

test('host contract baseline is the measured DSH 0.4.1-alpha.1 surface', () => {
  assert.equal(baseline.generatedFrom.version, '0.4.1-alpha.1')
  assert.ok(baseline.designTokens.includes('--dsw-alias-label-primary'))
  assert.ok(baseline.designTokens.includes('--dsw-font-xxxs-11'))
  assert.ok(baseline.slots.includes('settings.general.item'))
  assert.ok(baseline.slots.includes('settings.general.group'))
  assert.ok(baseline.dataAttributes.includes('data-slot-item'))
})

test('host primitives export the settings controls the convergence uses', () => {
  for (const name of ['Switch', 'Checkbox', 'Input', 'SegmentedControl', 'SegmentedTabs', 'Button']) {
    assert.ok(baseline.primitives.valueExports.includes(name), name + ' is in the host export table')
  }
  // Full runtime export table is in the baseline; the source index has only the
  // curated public surface (runtime adds icon names re-exported via export *).
  assert.ok(baseline.primitives.runtimeExports.includes('Switch'))
})

test('every data-* selector token is a host-published literal or plugin-owned', () => {
  // These are quotes from the reference design (Claude Design System) and do
  // not come from the host: they are documentation only, never selectors.
  const referenceOnly = new Set([
    'data-column-number', 'data-copied', 'data-copy', 'data-disclosure-',
    'data-gutter-buffer', 'data-line-type', 'data-token', 'data-windows-menu',
  ])
  const host = new Set(baseline.dataAttributes)
  const missing = selectorDataTokens(sources).filter((name) => !host.has(name)
    && !name.startsWith('data-cds-') && !name.startsWith('data-dsf-') && !referenceOnly.has(name))
  assert.deepEqual(missing, [], 'selector data hook not in the host contract baseline: ' + missing.join(', '))
})

test('new 0.4.1-alpha.1 hooks the theme relies on are real', () => {
  for (const name of ['data-read', 'data-diff', 'data-terminal', 'data-search', 'data-slot-item']) {
    assert.ok(baseline.dataAttributes.includes(name), name + ' must be in the host baseline')
  }
})

test('the hero headline uses the official HOC slot and keeps a distinct fallback mark', () => {
  assert.ok(baseline.slots.includes('conversation.hero.headline'), 'slot must exist in the host baseline')
  assert.match(code, /installGreetingSlot\(/, 'lifecycle installs the official slot adapter')
  assert.match(code, /slots\.inject\(GREETING_SLOT_KEY/, 'the adapter probes the headline slot')
  assert.match(code, /GREETING_SLOT_ATTR = 'data-cds-greeting-slot'/, 'official and fallback marks must be distinct')
})

test('the retired variant-hook polyfill is gone, not merely unused', () => {
  // 0.4.1-alpha.1 renders data-read and data-diff on the primitive cards itself.
  // The old DOM stamping module must not survive as a shadow implementation.
  assert.ok(!code.includes('installVariantHooks'), 'the old DOM stamp must be deleted')
  assert.ok(!code.includes('data-cds-variant'), 'no replacement stamp was introduced')
  assert.ok(code.includes('data-read'), 'the theme still keys on the native hook')
  assert.ok(code.includes('data-diff'), 'the theme still keys on the native hook')
})

test('the settings Switch is a host primitive, with a feature-detect fallback', () => {
  assert.match(code, /typeof primitives\.Switch === 'function'/, 'feature detection guards the host control')
  assert.match(code, /React\.createElement\(Switch,/, 'the host Switch is rendered when present')
  assert.ok(!code.includes('dct-toggle'), 'the hand-written .dct-toggle control/CSS is deleted')
})

test('the settings hairline selectors account for [data-slot-item] list item roots', () => {
  assert.match(code, /\[data-slot="settings\.general\.item"\] > \[data-slot-item\]:not\(:empty\) > \*/)
  assert.match(code, /\[data-slot="settings\.appearance\.item"\] > \[data-slot-item\]:not\(:empty\) > \*/)
  assert.match(code, /\[data-slot-item\]:last-child > \*/)
})

test('the 0.2.x salted class-name substring spellings are migrated', () => {
  // `[class*="_line_"]` was the old `_line_<hash>_<n>` spelling. The 0.3.0
  // names are `<hash>_line`; a selector carrying the old underscore boundaries
  // matches nothing (Hyrum's-law silent death). Cover the row-address family.
  for (const word of ['line', 'body', 'gutter', 'expand', 'path', 'add', 'del', 'gap']) {
    assert.ok(!code.includes('[class*="_' + word + '_"]'), 'old salted substring survives: ' + word)
    assert.ok(code.includes('[class*="_' + word + '"]'), 'new local-name substring missing: ' + word)
  }
})
