/**
 * Real-host contract tests for the two plugins against the installed DSH asar.
 *
 * WHY THIS FILE EXISTS. The plugin unit tests use fakes derived from the host
 * shape they were written against; they stayed green through the 0.4.1 upgrade
 * while SessionController.inspect had actually been removed. These tests read
 * the installed host package sources and built artifacts directly (and the
 * profile the app boots), so an upgrade that drops a surface the plugins rely
 * on fails here before a user finds it.
 *
 * They are version-pinned on purpose: the baseline and these assertions
 * describe 0.4.1-alpha.1. A newer host must fail this file until it is
 * re-audited and the baseline is refreshed. On a machine without Desktop they
 * skip.
 *
 *   node --test tools/test-host-compat.mjs
 *   npm run test:host
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_ASAR, readAsarHeader, readMember } from './host-contract.mjs'
import {
  PATCHES, applyEdits, patchState, resolveTarget, targetVariants,
} from './patch-asar.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const HOST_VERSION = '0.4.1-alpha.1'
const installed = existsSync(DEFAULT_ASAR)
const archive = installed ? readAsarHeader(DEFAULT_ASAR) : null
// patch-asar's archive shape uses `buf`/`dataOffset` instead of `buffer`/`dataStart`.
const patchArchive = installed ? { ...archive, buf: archive.buffer, dataOffset: archive.dataStart, file: DEFAULT_ASAR } : null

const profileDir = process.env.DSH_PROFILE_DIR
  ?? join(homedir(), '.dsh', 'profiles', process.env.DSH_PROFILE ?? 'desktop')
const profileManifest = join(profileDir, 'package.json')
const hasProfile = existsSync(profileManifest)

/** Host package source path under the archive root. */
const H = (pkg, file) => `dsh/node_modules/@deepseek-ai/${pkg}/${file}`

const PATHS = {
  dshPackage: 'dsh/package.json',
  baseline: join(ROOT, 'docs', 'host-contract-baseline.json'),
  presentation: H('dsh-tools', 'src/presentation.ts'),
  diffBlockSource: H('dsh-client-ui-primitives', 'src/client/DiffBlock.tsx'),
  diffBlockBuilt: H('dsh-client-ui-primitives', 'lib/client.js'),
  themeSettings: H('dsh-client-ui-theme', 'src/theme-settings.ts'),
  themeIndex: H('dsh-client-ui-theme', 'src/client/index.ts'),
  fontGroup: H('dsh-client-ui-theme', 'src/client/FontSettingsGroup.tsx'),
  generalCss: H('dsh-client-ui-settings-general', 'src/client/GeneralSection.module.css'),
  sessionController: H('dsh-api-session-controller', 'src/index.ts'),
  sessionData: H('dsh-session-data', 'src/data.ts'),
  sessionDataPersisted: H('dsh-session-data-persisted', 'src/index.ts'),
  heroSlots: H('dsh-client-ui-conversation', 'src/client/contract/slots.ts'),
  heroCall: H('dsh-client-ui-conversation', 'src/client/skeleton/EmptyHero.tsx'),
  accountGreeting: H('dsh-client-ui-settings-account', 'src/client/HeroGreeting.tsx'),
  renderer: H('dsh-client-ui-renderer', 'src/client/scoped-slots.tsx'),
  toolSlots: H('dsh-client-ui-tool', 'src/client/contract/slots.ts'),
}

/** Read one installed host source/artifact. Throws when the member is gone. */
function host(path) {
  assert.ok(archive, 'installed app.asar is unavailable')
  const text = readMember(archive, path)
  if (text === null) throw new Error(`installed host member missing: ${path}`)
  return text
}

/** Read one repository file. */
function repo(path) {
  return readFileSync(join(ROOT, path), 'utf8')
}

/** The baseline this repo expects the installed host to match. */
function baseline() {
  return JSON.parse(readFileSync(PATHS.baseline, 'utf8'))
}

test('installed host is the audited version and its baseline was refreshed from it', { skip: !installed }, () => {
  const pkg = JSON.parse(host(PATHS.dshPackage))
  assert.equal(pkg.name, '@deepseek-ai/dsh-desktop-runtime')
  assert.equal(pkg.version, HOST_VERSION,
    'host version changed: re-audit the surfaces below, refresh host-contract-baseline.json, then update these tests')
  const base = baseline()
  assert.equal(base.generatedFrom.version, pkg.version)
  assert.equal(base.generatedFrom.package, '@deepseek-ai/dsh-desktop-runtime')
})

test('plugin load: profile links both plugin bundles into the running profile', { skip: !installed || !hasProfile }, () => {
  const profile = JSON.parse(readFileSync(profileManifest, 'utf8'))
  const plugins = [
    ['dsh-cds-theme', 'cds-theme'],
    ['dsh-system-fonts', 'system-fonts'],
  ]
  for (const [name, dir] of plugins) {
    const dependency = profile.dependencies?.[name]
    assert.ok(typeof dependency === 'string' && dependency.startsWith('link:'),
      `${name} must still be a link install in the audited profile`)
    const linked = resolve(profileDir, dependency.slice('link:'.length))
    const expected = join(ROOT, 'plugins', dir)
    assert.equal(realpathSync(linked), realpathSync(expected), `${name} link target drifted`)
    assert.ok(profile.dsh?.profile?.bundles?.includes(name), `${name} must be in dsh.profile.bundles`)
    assert.ok(existsSync(join(profileDir, 'node_modules', name, 'package.json')),
      `${name} must resolve from the profile node_modules link`)
    const manifest = JSON.parse(repo(`plugins/${dir}/package.json`))
    assert.equal(manifest.name, name)
    assert.ok(existsSync(join(expected, 'client', 'client.js')), 'committed client artifact must exist')
  }
})

test('theme tokens: ctx.theme.overrideTokens is still a public method with the same shape', { skip: !installed }, () => {
  const source = host(PATHS.themeIndex)
  assert.match(source, /overrideTokens\(source: string, tokens: ThemeTokenOverrides\): \(\) => void/,
    'the token-override API the theme uses must remain public')
  assert.ok(baseline().designTokens.includes('--dsw-alias-label-primary'))
})

test('font settings: host still has three roles, no font slot, and no official font catalogue', { skip: !installed }, () => {
  const settings = host(PATHS.themeSettings)
  assert.match(settings, /FONT_ROLES\s*=\s*\['text',\s*'code',\s*'terminal'\]\s+as const/,
    'a fourth official UI font role would change dsh-system-fonts')
  assert.match(settings, /FONT_FAMILY_FIELDS\s*=\s*\{/)
  assert.match(settings, /fontFamilyVariable\(kind: FontRole\)/)
  const group = host(PATHS.fontGroup)
  assert.ok(!/renderSlot\b/.test(group),
    'the built-in font group gained a renderSlot: inspect whether system-fonts can stop DOM-merging')
  assert.match(group, /family\('text'\)/)
  assert.match(group, /family\('terminal'\)/)
  assert.ok(!baseline().slots.some((key) => /font/i.test(key)),
    'a font-named slot appeared: re-audit the plugin row merge contract')
  assert.match(repo('plugins/system-fonts/client/src/lifecycle.js'),
    /slots\.inject\('settings\.general\.item'/)
  assert.match(repo('plugins/system-fonts/client/src/merge.js'), /data-slot-item/)

  // 0.4.1 draws registration separators as ::before on the list-item wrapper,
  // not as a border on the row. Collapsed plugin rows are only display:none, so
  // their non-empty wrappers would each add a line; the plugin must suppress them.
  assert.match(host(PATHS.generalCss), /\[data-slot-item\]:not\(:empty\)::before/,
    'the host still draws separators from non-empty slot-item wrappers')
  assert.match(repo('plugins/system-fonts/client/src/panel.js'),
    /\[data-slot="settings\.general\.item"\] > \[data-slot-item\]:has\(> \[data-dsf-collapsed\]\)::before/,
    'system-fonts must hide the host separator for collapsed-hidden rows')
  assert.match(repo('plugins/cds-theme/client/src/styles.js'),
    /\[data-slot="settings\.general\.item"\] > \[data-slot-item\]:has\(button\[aria-pressed\]:not\(\[role="switch"\]\)\)::before/,
    'cds-theme must suppress the host separator when it hides the appearance row')
})

test('cold-session paste: 0.4.1 has no SessionController.inspect and does expose sessionData read-only open', { skip: !installed }, () => {
  const controller = host(PATHS.sessionController)
  assert.ok(!/^\s*(?:async\s+)?inspect\s*\(/m.test(controller),
    'SessionController.inspect is a method again or returns: re-check paste-route workspace resolution')
  assert.ok(!controller.includes('inspect(sessionId'),
    'inspect(sessionId) still appears in the SessionController: re-audit')

  const data = host(PATHS.sessionData)
  assert.match(data, /open\(id: SessionId, options: SessionDataWriteOptions\): Promise<SessionData>/)
  assert.match(data, /open\(id: SessionId, options: SessionDataReadOptions\): Promise<ReadonlySessionData>/)
  const persisted = host(PATHS.sessionDataPersisted)
  assert.match(persisted, /if \(options\.mode === 'read'\) return this\.openRead\(id, options\.signal\)/,
    'read-only open is the supported way to read a persisted header without resuming a Session')

  const route = repo('plugins/cds-theme/lib/paste-route.js')
  assert.match(route, /dataService\.open\(sessionId, \{ mode: 'read' \}\)/,
    'the paste route must use the official read-only persisted-session path')
  assert.ok(route.indexOf("get('sessionData')") < route.indexOf("get('sessionController')"),
    'the supported sessionData path must run before the pre-0.4.1 inspect fallback')
})

test('hero headline: the official HOC slot exists, host greeting can replace children, and the theme wraps outermost', { skip: !installed }, () => {
  assert.ok(baseline().slots.includes('conversation.hero.headline'))
  const slots = host(PATHS.heroSlots)
  assert.match(slots, /'conversation\.hero\.headline': \{ kind: 'hoc'; scope: 'root'; inline: true \}/)
  assert.match(host(PATHS.heroCall),
    /renderSlot\('conversation\.hero\.headline', \{\}, \{ children: defaultHeadline \}\)/)

  // The host's own account-greeting layer replaces the default text when it
  // greets (it does not forward children). Only a layer with lower order is
  // outside it; the renderer sorts ascending and the lowest order is outermost.
  const greeting = host(PATHS.accountGreeting)
  assert.match(greeting, /if \(greeting === undefined \|\| !signedIn\) return children/)
  assert.match(greeting, /return <span className=\{css\.greeting\}>/)
  assert.match(host(PATHS.renderer),
    /\.sort\(\(a, b\) => \(a\.options\.order \?\? 0\) - \(b\.options\.order \?\? 0\)\)/,
    'HOC layers must still sort by ascending order (lowest = outermost)')

  const adapter = repo('plugins/cds-theme/client/src/hero-slot.js')
  assert.match(adapter, /GREETING_SLOT_KEY = 'conversation\.hero\.headline'/)
  assert.match(adapter, /order: -1/,
    'the theme layer must stay outside account-greeting so its clone also wraps a replaced greeting')
  assert.match(adapter, /slots\.register\(/)
  assert.match(repo('plugins/cds-theme/client/src/lifecycle.js'), /installGreetingSlot\(/)
})

test('diff start lines: still no official field, and the 0.4.1 patch resolves and numbers rows correctly in memory', { skip: !installed }, () => {
  const presentation = host(PATHS.presentation)
  const start = presentation.indexOf('export interface FileDiff')
  assert.ok(start >= 0)
  const block = presentation.slice(start, presentation.indexOf('}', start) + 1)
  assert.ok(!/oldStart|newStart/.test(block),
    'FileDiff gained start-line fields: re-audit whether the host patches can retire')

  const diffSource = host(PATHS.diffBlockSource)
  assert.ok(!/oldStart|newStart|data-diff-new-start/.test(diffSource),
    'DiffBlock source mentions a start line: inspect whether a public start-line channel exists now')
  const toolSlots = host(PATHS.toolSlots)
  const annotationStart = toolSlots.indexOf('export interface ToolCallAnnotationOwnerProps')
  assert.ok(annotationStart >= 0)
  const annotationBlock = toolSlots.slice(annotationStart, toolSlots.indexOf('}', annotationStart) + 1)
  assert.ok(!/oldStart|newStart/.test(annotationBlock),
    'tool.call.annotation gained diff-line data: it may become a supported channel')

  const hunkLines = PATCHES.find((patch) => patch.id === 'hunk-lines')
  const diffStart = PATCHES.find((patch) => patch.id === 'diff-start-attrs')
  assert.ok(hunkLines && diffStart)

  for (const [patch, targetIds] of [
    [hunkLines, ['host-meta', 'client-narrow-diffs']],
    [diffStart, ['diff-block-rows']],
  ]) {
    for (const targetId of targetIds) {
      const target = patch.targets.find((entry) => entry.id === targetId)
      assert.ok(target, `missing target ${targetId}`)
      const resolution = resolveTarget(patchArchive, target)
      assert.equal(resolution.error, undefined, `${patch.id}/${targetId}: ${resolution.error ?? 'not resolvable'}`)
      assert.ok(resolution.chosen.variant.build.includes(HOST_VERSION),
        `${patch.id}/${targetId} resolved to an unexpected build: ${resolution.chosen.variant.build}`)
    }
  }

  assert.ok(['unpatched', 'patched'].includes(patchState(patchArchive, hunkLines).state),
    'the data-layer patch must be applicable or installed, not unavailable/partial')
  assert.ok(['unpatched', 'patched'].includes(patchState(patchArchive, diffStart).state),
    'the render-layer patch must be applicable or installed, not unavailable/partial')

  // Exercise the patched DiffBlock against the REAL shipped client module,
  // without writing the archive. This catches anchor drift and wrong start math.
  const variant = targetVariants(diffStart.targets.find((entry) => entry.id === 'diff-block-rows'))
    .find((entry) => entry.build.includes(HOST_VERSION))
  assert.ok(variant)
  const original = host(PATHS.diffBlockBuilt)
  const diffState = patchState(patchArchive, diffStart).state
  const patched = diffState === 'patched' ? original : applyEdits(original, variant)
  const newAttrCount = patched.split('"data-diff-new-start":row.start===void 0?void 0:row.start.newStart').length - 1
  const oldAttrCount = patched.split('"data-diff-old-start":row.start===void 0?void 0:row.start.oldStart').length - 1
  assert.equal(newAttrCount, 2, 'both head and tail row maps must publish the new-side start attribute')
  assert.equal(oldAttrCount, 2, 'both head and tail row maps must publish the old-side start attribute')

  const fnStart = patched.indexOf('function buildRows(diffs){')
  const fnEnd = patched.indexOf('}function contentLines(text){', fnStart)
  assert.ok(fnStart >= 0 && fnEnd > fnStart, 'buildRows is no longer where the variant patches it')
  const makeBuildRows = new Function('localHunks', patched.slice(fnStart, fnEnd + 1) + '; return buildRows;')
  const buildRows = makeBuildRows((diff) => diff.hunks)

  // Stub localHunks returns explicitly supplied sub-hunks. First meta hunk is a
  // file region starting at old 40 / new 42 and has two discontinuous pieces.
  const rows = buildRows([{
    path: 'demo.js', oldStart: 40, newStart: 42,
    hunks: [
      { oldStart: 1, newStart: 1, lines: ['-old', '+new', ' context'] },
      { oldStart: 4, newStart: 5, lines: ['+later'] },
    ],
  }])
  // First row of each local hunk carries the re-based starts; later rows do not.
  assert.deepEqual(rows.map((row) => row.kind), ['path', 'del', 'add', 'context', 'gap', 'add'])
  assert.deepEqual(rows[1].start, { newStart: 42, oldStart: 40 })
  assert.equal(rows[2].start, undefined)
  assert.equal(rows[3].start, undefined)
  assert.deepEqual(rows[5].start, { newStart: 46, oldStart: 43 })

  // A fallback local hunk (structuredPatch gave up) has no own starts. It must
  // publish nothing rather than a NaN/undefined-derived number.
  const fallback = buildRows([{ path: 'x.js', oldStart: 5, newStart: 6, hunks: [{ lines: ['+x'] }] }])
  assert.equal(fallback[1].start, undefined)
})

// Kept separate so the failure message names the official API that is available
// but not migrated yet, instead of mixing it into the retired-hero assertion.
test('follow-up: conversation.hero.frame exists as an official HOC layer for the ocean backdrop', { skip: !installed }, () => {
  const slots = host(PATHS.heroSlots)
  assert.match(slots, /'conversation\.hero\.frame': \{ kind: 'hoc'; scope: 'root'; owner: HeroFrameOwnerProps \}/)
  assert.ok(baseline().slots.includes('conversation.hero.frame'))
})
