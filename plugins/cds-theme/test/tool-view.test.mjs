/**
 * The theme's own tool views: protocol parsing, state, and the rendered card.
 *
 * These are DOM-level assertions on the tree the components return, using the
 * same fake-React harness as `diffview.test.mjs`. They pin the four acceptance
 * points the handoff names: a running spinner lives in normal flow, a failure
 * is colour-only (red header, no exit-code capsule) with the marker stripped
 * from the output, search hits render grouped with file line numbers, and a
 * generic tool gets the same three-part shell.
 *
 *   node test/tool-view.test.mjs
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  createToolViewEntries,
} from '../client/src/tool-views.js'
import {
  parseExitStatus,
  parseMessageReceipt,
  tokenizeShell,
  toolState,
  resultText,
} from '../client/src/tool-model.js'
import {
  TOOL_CARD_ATTR,
  TOOL_HEAD_ATTR,
  TOOL_REQUEST_ATTR,
  TOOL_RESPOND_ATTR,
  TOOL_STATUS_ATTR,
} from '../client/src/tool-card.js'
import { makeT, makeTranslator, zh } from '../client/src/locales.js'
import { buildCssFor } from '../client/src/styles.js'
import { sanitize } from '../client/src/constants.js'

// ---------------------------------------------------------------- harness

function fakeReact() {
  return {
    createElement(type, props) {
      const children = Array.prototype.slice.call(arguments, 2)
      if (typeof type === 'function') {
        return type(Object.assign({}, props || {}, { children }))
      }
      return { type, props: props || {}, children }
    },
    useMemo(fn) { return fn() },
    useState(initial) { return [typeof initial === 'function' ? initial() : initial, function noop() {}] },
    useEffect() {},
    useRef(initial) { return { current: initial === undefined ? null : initial } },
  }
}

/** A fake React whose FIRST useState (the ToolCard's output fold) starts open. */
function fakeReactOpen() {
  const base = fakeReact()
  const originalUseState = base.useState
  let first = true
  return Object.assign(base, {
    useState(initial) {
      if (first) { first = false; return [true, function noop() {}] }
      return originalUseState(initial)
    },
  })
}

/** A fake React whose SECOND useState (the CopyButton's copied tick) is true. */
function fakeReactCopied() {
  const base = fakeReact()
  const originalUseState = base.useState
  let calls = 0
  return Object.assign(base, {
    useState(initial) {
      calls += 1
      if (calls === 2) return [true, function noop() {}]
      return originalUseState(initial)
    },
  })
}

function views(factory) {
  const entries = createToolViewEntries({ React: (factory || fakeReact)() })
  return new Map(entries.map(function (entry) { return [entry.key, entry.component] }))
}

function render(key, block, options) {
  const config0 = options || {}
  const map = views(config0.reactFactory)
  const View = map.get(key)
  if (View === undefined) throw new Error('no view registered for ' + key)
  const config = options || {}
  return View({
    toolName: key,
    block,
    cwd: config.cwd === undefined ? 'C:/work' : config.cwd,
    home: 'C:/Users/HwFee',
    openFile: config.openFile,
    inspect: config.inspect,
    loadImage: function loadImage() {},
    useDisclosure: function useDisclosure() {
      return { expanded: config.expanded !== false, toggle: function toggle() {} }
    },
    t: config.t || function t(key2, params) { return makeTranslator(zh)(key2, params) },
  })
}

function findAll(node, predicate, out) {
  const result = out || []
  if (node === null || typeof node !== 'object') return result
  if (Array.isArray(node)) {
    for (const child of node) findAll(child, predicate, result)
    return result
  }
  if (predicate(node)) result.push(node)
  for (const child of node.children || []) findAll(child, predicate, result)
  return result
}

function flat(node) {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(flat).join('')
  if (node === null || typeof node !== 'object') return ''
  return (node.children || []).map(flat).join('')
}

function hasProp(name) {
  return function (node) { return node.props !== undefined && Object.hasOwn(node.props, name) }
}

function argView(values) {
  return {
    text(key) { return values[key] },
    complete() { return true },
    has(key) { return Object.hasOwn(values, key) },
    value(key) { return values[key] },
  }
}

function started(name, values, callId) {
  return {
    phase: 'start',
    callId: callId || 'call-1',
    name,
    argsRaw: JSON.stringify(values),
    args: argView(values),
    subCalls: [],
  }
}

function settled(name, values, content, extra) {
  const options = extra || {}
  return {
    kind: 'tool-result',
    callId: options.callId || 'call-1',
    name,
    call: { name, argsRaw: JSON.stringify(values) },
    args: argView(values),
    content: content.map(function (text) { return { type: 'text', text } }),
    isError: options.isError === true,
    error: options.error,
    meta: options.meta === undefined ? {} : options.meta,
    subCalls: [],
  }
}

// ------------------------------------------------------------- pure model

test('tokenizeShell colours command, flags, arguments, operators and strings', function () {
  const tokens = tokenizeShell('git commit -m "hello world" && ls -la')
  assert.deepEqual(tokens.map(function (token) { return token.kind }), [
    'command', 'plain', 'arg', 'plain', 'flag', 'plain', 'string', 'plain', 'operator', 'plain', 'command', 'plain', 'flag',
  ])
  assert.equal(tokens[0].text, 'git')
  assert.equal(tokens[4].text, '-m')
  assert.equal(tokens[6].text, '"hello world"')
  assert.equal(tokens[8].text, '&&')
  assert.equal(tokens[10].text, 'ls')
})

test('parseExitStatus removes the host marker and reports code, null and signal', function () {
  assert.deepEqual(parseExitStatus('ok\n[exit code: 0]'), { output: 'ok', exitCode: 0, signal: undefined })
  assert.deepEqual(parseExitStatus('boom\n[exit code: 1]'), { output: 'boom', exitCode: 1, signal: undefined })
  assert.deepEqual(parseExitStatus('partial\n[exit code: null]'), { output: 'partial', exitCode: null, signal: undefined })
  assert.deepEqual(parseExitStatus('gone\n[killed by signal: SIGTERM]'), { output: 'gone', exitCode: undefined, signal: 'SIGTERM' })
  assert.deepEqual(parseExitStatus('[gitbash · C:/Program Files/Git/bin/bash.exe] exit 0\nhello'), { output: 'hello', exitCode: 0, signal: undefined })
  assert.deepEqual(parseExitStatus('plain output'), { output: 'plain output', exitCode: undefined, signal: undefined })
})

test('parseMessageReceipt collapses host receipts and passes prose through', function () {
  assert.deepEqual(parseMessageReceipt('{"status":"accepted"}'), { kind: 'accepted', rest: '' })
  assert.deepEqual(parseMessageReceipt('{"status":"queued"}'), { kind: 'queued', rest: '' })
  assert.deepEqual(parseMessageReceipt('{"status":"accepted","message":"hi there"}'), { kind: 'accepted', rest: 'hi there' })
  assert.deepEqual(parseMessageReceipt('message delivered to agent reviewer'), { kind: 'delivered', rest: '' })
  assert.deepEqual(parseMessageReceipt('channel closed'), { kind: 'text', rest: 'channel closed' })
  assert.deepEqual(parseMessageReceipt('{"status":"mystery"}'), { kind: 'text', rest: '{"status":"mystery"}' })
})

test('toolState reports preparing, running, stopped and failing meta as error', function () {
  assert.equal(toolState({ phase: 'preparing', name: 'bash' }), 'preparing')
  assert.equal(toolState({ phase: 'start', name: 'bash' }), 'running')
  assert.equal(toolState(settled('bash', {}, ['ok'])), 'ok')
  assert.equal(toolState(settled('bash', {}, ['fail'], { isError: true })), 'error')
  assert.equal(toolState(settled('bash', {}, ['stopped'], { error: { name: 'AbortError', code: 'interrupted' } })), 'stopped')
  assert.equal(toolState(settled('bash', {}, ['stopped'], { meta: { stopped: true } })), 'error')
})

test('resultText flattens text blocks and falls back to the structured error', function () {
  assert.equal(resultText({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }), 'a\nb')
  assert.equal(resultText({ content: [], error: { name: 'Boom', code: 'E_BOOM' } }), 'Boom: E_BOOM')
})

// ------------------------------------------------------------- the views

test('bash renders one request card, an in-flow spinner, and failure as colour only', function () {
  const running = render('bash', started('bash', { command: 'sleep 2', description: 'Waiting for the build' }))
  const spinner = findAll(running, hasProp('data-cds-tool-spinner'))
  assert.equal(spinner.length, 1, 'a running bash row shows one spinner')
  assert.equal(spinner[0].type, 'span')
  assert.equal(spinner[0].props.className, 'dct-tool-spinner')
  assert.equal(spinner[0].props.style, undefined, 'the spinner must be a normal flex child, never absolutely seated')
  assert.ok(flat(running).includes('Waiting for the build'))

  const done = render('bash', settled('bash', { command: 'echo hi', description: 'Checked the build' }, ['hi\n[exit code: 1]']))
  const capsules = findAll(done, hasProp(TOOL_STATUS_ATTR))
  assert.equal(capsules.length, 0, 'a failure shows no exit-code capsule — the red header is the whole signal')
  assert.equal(findAll(done, hasProp(TOOL_CARD_ATTR))[0].props['data-state'], 'error',
    'a non-zero exit turns the card (and therefore the header) red')
  assert.ok(!flat(done).includes('退出码'), 'the exit code is never spelled out')
  const output = findAll(done, hasProp(TOOL_RESPOND_ATTR))
  assert.equal(output.length, 1)
  assert.equal(flat(output[0]), 'hi', 'the metadata tail is stripped from the bare output')
  assert.ok(!flat(done).includes('[exit code: 1]'), 'no raw marker survives anywhere in the card')
  assert.equal(findAll(done, hasProp(TOOL_REQUEST_ATTR)).length, 1)
  assert.equal(findAll(done, hasProp(TOOL_HEAD_ATTR)).length, 1)
  assert.equal(findAll(done, hasProp(TOOL_CARD_ATTR)).length, 1)
})

test('bash maps a non-zero exit to the error state without any status capsule', function () {
  const running = render('bash', started('bash', { command: 'sleep 1', description: 'Wait', run_in_background: true }))
  assert.equal(flat(findAll(running, hasProp(TOOL_STATUS_ATTR))[0]), '后台运行',
    'the background capsule survives: it describes the run mode, not the result')

  const done = render('bash', settled('bash', { command: 'false', description: 'Check' }, ['\n[exit code: 2]']))
  assert.equal(findAll(done, hasProp(TOOL_STATUS_ATTR)).length, 0)
  assert.equal(findAll(done, hasProp(TOOL_CARD_ATTR))[0].props['data-state'], 'error')
  assert.equal(flat(done).includes('Check'), true)
})

test('bash keeps the exit-code strip on an error block, still capsule-free', function () {
  const tree = render('bash', settled('bash', { command: 'false', description: 'Check' }, ['boom\n[exit code: 1]'], { isError: true }))
  assert.equal(findAll(tree, hasProp(TOOL_STATUS_ATTR)).length, 0,
    'even an isError failure is colour-only')
  assert.equal(findAll(tree, hasProp(TOOL_CARD_ATTR))[0].props['data-state'], 'error')
  const output = findAll(tree, hasProp(TOOL_RESPOND_ATTR))
  assert.equal(flat(output[0]), 'boom', 'the tail must not survive in the bare output')
  assert.ok(!flat(tree).includes('[exit code: 1]'))
})

test('the disclosure chevron is a downward chevron, not an arrow', function () {
  const tree = render('bash', settled('bash', { command: 'echo hi', description: 'Check' }, ['hi']))
  const paths = findAll(tree, function (node) { return node.type === 'path' && typeof node.props.d === 'string' })
  assert.ok(paths.some(function (node) { return node.props.d === 'M4 6l4 4 4-4' }),
    'the chevron path exists')
  assert.ok(!paths.some(function (node) { return node.props.d.includes('M4 6L12 6') }),
    'the old horizontal-bar left arrow must never come back')
})

test('while running or preparing the spinner replaces the chevron; once settled the chevron returns', function () {
  const chevrons = function (tree) {
    return findAll(tree, function (node) {
      return node.props !== undefined && node.props.className === 'dct-tool-chevron'
    })
  }
  const headLead = function (tree) {
    return findAll(tree, hasProp(TOOL_HEAD_ATTR))[0].children[0]
  }
  const chevronPath = function (tree) {
    return findAll(tree, function (node) {
      return node.type === 'path' && node.props !== undefined && node.props.d === 'M4 6l4 4 4-4'
    }).length
  }

  const running = render('bash', started('bash', { command: 'sleep 2', description: 'Waiting' }))
  assert.equal(findAll(running, hasProp('data-cds-tool-spinner')).length, 1)
  assert.equal(chevrons(running).length, 0, 'a running card must not draw the chevron beside the spinner')
  assert.equal(chevronPath(running), 0, 'no chevron glyph survives while running')
  assert.equal(headLead(running).props.className, 'dct-tool-spinner',
    'the spinner takes the chevron\'s seat as the first header child, not a second icon after it')

  const preparing = render('bash', {
    phase: 'preparing',
    callId: 'call-2',
    name: 'bash',
    args: {
      has(key) { return key === 'command' || key === 'description' },
      complete(key) { return key === 'description' },
      text(key) { return key === 'command' ? 'echo partial' : key === 'description' ? 'Preparing' : undefined },
      value(key) { return key === 'description' ? 'Preparing' : undefined },
    },
    subCalls: [],
  })
  assert.equal(findAll(preparing, hasProp('data-cds-tool-spinner')).length, 1)
  assert.equal(chevrons(preparing).length, 0, 'a preparing card is still unfinished: spinner, not chevron')
  assert.equal(headLead(preparing).props.className, 'dct-tool-spinner')

  const done = render('bash', settled('bash', { command: 'echo hi', description: 'Check' }, ['hi']))
  assert.equal(findAll(done, hasProp('data-cds-tool-spinner')).length, 0)
  assert.equal(chevrons(done).length, 1, 'a settled card shows the chevron again')
  assert.equal(headLead(done).props.className, 'dct-tool-chevron')

  const failed = render('bash', settled('bash', { command: 'false', description: 'Check' }, ['boom\n[exit code: 1]']))
  assert.equal(findAll(failed, hasProp('data-cds-tool-spinner')).length, 0)
  assert.equal(chevrons(failed).length, 1, 'a failed (settled) card shows the chevron, not the spinner')
})

test('the spinner is a round-capped SVG arc rotating once a second, not a bordered box', function () {
  const running = render('bash', started('bash', { command: 'sleep 2', description: 'Waiting' }))
  const spinner = findAll(running, hasProp('data-cds-tool-spinner'))[0]
  const glyphs = findAll(spinner, function (node) { return node.type === 'svg' })
  assert.equal(glyphs.length, 1, 'the spinner glyph is one inline SVG')
  assert.equal(glyphs[0].props.viewBox, '0 0 24 24')
  assert.equal(glyphs[0].props.stroke, 'currentColor', 'the arc follows the header colour')
  assert.equal(glyphs[0].props.strokeLinecap, 'round', 'the arc ends are round-capped')
  const arcs = findAll(spinner, function (node) { return node.type === 'path' })
  assert.equal(arcs.length, 1, 'the glyph is a single circular arc path')
  assert.equal(arcs[0].props.d, 'M21 12a9 9 0 1 1-6.219-8.56',
    'the loader-circle arc geometry stays a true circle at 14px')

  const refined = buildCssFor(sanitize({}))
  const spinnerRules = refined.slice(
    refined.indexOf('.dct-tool-spinner {'),
    refined.indexOf('@keyframes dct-tool-spin'),
  )
  assert.ok(spinnerRules.includes('animation: dct-tool-spin 1s linear infinite;'),
    'the arc rotates at the standard one-second linear cadence')
  assert.ok(!spinnerRules.includes('border:'),
    'no bordered-box ring: four mitered border segments read as a polygon at this size')
  assert.ok(!spinnerRules.includes('border-radius: 50%'))
  const keyframes = refined.slice(
    refined.indexOf('@keyframes dct-tool-spin'),
    refined.indexOf('@media (prefers-reduced-motion: reduce)', refined.indexOf('@keyframes dct-tool-spin')),
  )
  assert.ok(keyframes.includes('rotate(360deg)'), 'each turn is a full rotation')
  assert.ok(refined.includes('.dct-tool-spinner svg { animation-duration: 1.6s; }'),
    'reduced motion slows the arc instead of spinning it at full speed')
})

test('request labels are uppercase: PATTERN, PATH, INCLUDE, TO, QUERY and URL alike', function () {
  const refined = buildCssFor(sanitize({}))
  const fieldRule = refined.slice(
    refined.indexOf('.dct-field-label {'),
    refined.indexOf('.dct-field-value {'),
  )
  assert.ok(fieldRule.includes('text-transform: uppercase;'), 'field labels render uppercase')
  assert.ok(!fieldRule.includes('text-transform: lowercase'), 'field labels must not be lowercased')
  const requestRule = refined.slice(
    refined.indexOf('.dct-request-label {'),
    refined.indexOf('.dct-search-request,'),
  )
  assert.ok(requestRule.includes('text-transform: uppercase;'), 'request labels render uppercase')
  assert.ok(!requestRule.includes('text-transform: lowercase'), 'request labels must not be lowercased')

  const labelTexts = function (tree, className) {
    return findAll(tree, function (node) {
      return node.props !== undefined && node.props.className === className
    }).map(flat)
  }
  const en = makeT(undefined)

  const grepTree = render('grep', settled('grep', { pattern: 'needle', path: 'src', include: '*.ts' }, ['src/a.ts:2:needle']), { t: en })
  assert.deepEqual(labelTexts(grepTree, 'dct-request-label'), ['PATTERN'])
  assert.deepEqual(labelTexts(grepTree, 'dct-field-label'), ['PATH', 'INCLUDE'])

  const messageTree = render('send_message', settled('send_message', { agent: 'reviewer', message: 'hi' }, ['message delivered to agent reviewer']), { t: en })
  assert.deepEqual(labelTexts(messageTree, 'dct-request-label'), ['TO'])

  const searchTree = render('web_search', settled('web_search', { queries: ['harness release'] }, ['answer text']), { t: en })
  assert.deepEqual(labelTexts(searchTree, 'dct-request-label'), ['QUERY'])

  const fetchTree = render('web_fetch', settled('web_fetch', { url: 'https://example.com/docs' }, ['fetched body']), { t: en })
  assert.deepEqual(labelTexts(fetchTree, 'dct-request-label'), ['URL'])
})

test('grep renders grouped hits with file line numbers and no match-count capsule', function () {
  const block = settled('grep', { pattern: 'needle', path: 'src' }, ['src/a.ts:2:needle'], {
    meta: {
      shape: 'matches',
      files: [{ path: 'src/a.ts', matches: [{ lineNumber: 2, line: 'const needle = 1' }] }],
      truncated: false,
      total: 1,
    },
  })
  const tree = render('grep', block)
  assert.equal(findAll(tree, hasProp(TOOL_STATUS_ATTR)).length, 0,
    'no status capsule of any kind sits on the search header line')
  assert.ok(!flat(tree).includes('1 处命中'), 'the match total is not spelled out anywhere')
  assert.ok(flat(tree).includes('src/a.ts'))
  assert.ok(flat(tree).includes('const needle = 1'))
  assert.equal(findAll(tree, function (node) {
    return node.props !== undefined && node.props.className === 'dct-search-number'
  }).length, 1)

  const enTree = render('grep', block, { t: makeT(undefined) })
  assert.equal(findAll(enTree, hasProp(TOOL_STATUS_ATTR)).length, 0)
  assert.ok(!flat(enTree).includes('1 match'), 'no `1 match` lozenge in English either')

  const globTree = render('glob', settled('glob', { pattern: '**/*.ts' }, ['src/a.ts'], {
    meta: { shape: 'paths', paths: ['src/a.ts'], truncated: false, total: 1 },
  }))
  assert.equal(findAll(globTree, hasProp(TOOL_STATUS_ATTR)).length, 0,
    'glob shares the search view, so its header line is capsule-free too')
})

test('grep and glob display workspace-relative paths while opening the originals', function () {
  let opened = []
  const openFile = function (path) { opened.push(path) }
  const block = settled('grep', { pattern: 'needle', path: 'C:/work/src' }, ['src/a.ts:2:needle'], {
    meta: {
      shape: 'matches',
      files: [{ path: 'C:/work/src/a.ts', matches: [{ lineNumber: 2, line: 'const needle = 1' }] }],
      truncated: false,
      total: 1,
    },
  })
  const tree = render('grep', block, { openFile })
  assert.ok(!flat(tree).includes('C:/work'), 'no absolute workspace path survives anywhere in the card')
  assert.ok(flat(tree).includes('needle · src'), 'the header summary carries the relative search directory')
  assert.ok(flat(tree).includes('src/a.ts'), 'a hit file displays relative to the workspace')
  const hitButton = findAll(tree, function (node) {
    return node.props !== undefined && node.props.className === 'dct-path dct-path-button' && flat(node) === 'src/a.ts'
  })[0]
  assert.ok(hitButton !== undefined, 'the hit path is still a button')
  hitButton.props.onClick({ stopPropagation: function () {} })
  assert.deepEqual(opened, ['C:/work/src/a.ts'], 'the click opens the authored path, not the shortened label')

  const outside = render('glob', settled('glob', { pattern: '**/*.ts', path: 'C:/elsewhere/proj' }, ['a.ts'], {
    meta: { shape: 'paths', paths: ['C:/elsewhere/proj/a.ts'], truncated: false, total: 1 },
  }))
  assert.ok(flat(outside).includes('C:/elsewhere/proj'),
    'outside the workspace the absolute path stays — it is the identification')
})

test('a failed search keeps its normal header red and shows the error once, shortened', function () {
  const tree = render('grep', settled('grep', { pattern: 'needle', path: 'C:/work/src' },
    ['Error: cannot read "C:/work/src/a.js": not found'], { isError: true }))
  assert.equal(findAll(tree, hasProp(TOOL_CARD_ATTR))[0].props['data-state'], 'error',
    'the failure state turns the header line red')
  const head = findAll(tree, hasProp(TOOL_HEAD_ATTR))[0]
  assert.ok(flat(head).includes('needle · src'), 'the header still names the search, not the error')
  assert.ok(!flat(head).includes('cannot read'), 'the error sentence never enters the header')
  const output = findAll(tree, hasProp(TOOL_RESPOND_ATTR))
  assert.equal(output.length, 1)
  assert.equal(flat(output[0]), 'Error: cannot read "src/a.js": not found',
    'the expanded body is the one place the error is spelled out, workspace-relative')
})

test('a failed edit names the relative file in a red header and shortens its error body', function () {
  const tree = render('edit', settled('edit', { file_path: 'C:/work/src/a.js' },
    ['Error: cannot read "C:/work/src/a.js": not found'], { isError: true }))
  assert.ok(flat(tree).includes('编辑失败 src/a.js'), 'the header names the file, relatively')
  assert.ok(!flat(tree).includes('C:/work'), 'no absolute workspace path survives in header or body')
  assert.ok(flat(tree).includes('Error: cannot read "src/a.js": not found'),
    'the body carries the error once, shortened')
  const refined = buildCssFor(sanitize({}))
  assert.ok(refined.includes('[data-cds-diffrow][data-state="error"] [data-cds-diffrow-head]'),
    'and the failed header is the red one')
})

test('owned summaries carry the middot separator the native rows use', function () {
  const withSummary = render('bash', settled('bash',
    { command: 'echo hi', description: 'Check', workdir: 'src' }, ['hi']))
  const seps = findAll(withSummary, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-sep'
  })
  assert.equal(seps.length, 1, 'title and summary are separated like the host rows')
  assert.equal(flat(seps[0]), '·')
  const bare = render('bash', settled('bash', { command: 'echo hi', description: 'Check' }, ['hi']))
  assert.equal(findAll(bare, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-sep'
  }).length, 0, 'no dangling separator when there is no summary')
  const refined = buildCssFor(sanitize({}))
  assert.ok(refined.includes('.dct-tool-sep {'), 'the separator has its rule inside refine')
  assert.ok(!buildCssFor(sanitize({ refine: false })).includes('.dct-tool-sep'),
    'and it leaves with the owned cards when refine is off')
})

test('todo_write hides the redundant ack line on success and keeps error output', function () {
  const okTree = render('todo_write', settled('todo_write', {
    todos: [{ content: 'Step 1', status: 'completed' }, { content: 'Step 2', status: 'in_progress' }],
  }, ['Updated todo list: 0 pending, 1 in progress, 1 completed.']))
  assert.equal(findAll(okTree, hasProp(TOOL_RESPOND_ATTR)).length, 0)
  assert.ok(!flat(okTree).includes('Updated todo list'))

  const errTree = render('todo_write', settled('todo_write', {
    todos: [{ content: 'Step 1', status: 'pending' }],
  }, ['Validation failed'], { isError: true }))
  assert.equal(flat(findAll(errTree, hasProp(TOOL_RESPOND_ATTR))[0]), 'Validation failed')
})

test('todo header carries neither a capsule nor a progress meter, and items carry three states', function () {
  const byClass = function (tree, className) {
    return findAll(tree, function (node) {
      return node.props !== undefined && node.props.className === className
    })
  }
  const tree = render('todo_write', settled('todo_write', {
    todos: [
      { content: 'Step 1', status: 'completed' },
      { content: 'Step 2', status: 'completed' },
      { content: 'Step 3', status: 'in_progress' },
      { content: 'Step 4', status: 'pending' },
    ],
  }, ['Updated todo list: 1 pending, 1 in progress, 2 completed.']))

  assert.equal(findAll(tree, hasProp(TOOL_STATUS_ATTR)).length, 0,
    'no `2/4 done` capsule squats against the title any more')
  assert.ok(!flat(tree).includes('完成 2/4'), 'the old capsule wording is gone')
  for (const meterClass of ['dct-tool-progress', 'dct-tool-progress-track', 'dct-tool-progress-fill', 'dct-tool-progress-label']) {
    assert.equal(byClass(tree, meterClass).length, 0,
      'no progress meter on the todo header either: ' + meterClass)
  }
  assert.ok(!flat(tree).includes('2/4'), 'the done/total count is not shown in the header at all')

  const items = byClass(tree, 'dct-todo-item')
  assert.deepEqual(items.map(function (item) { return item.props['data-status'] }),
    ['completed', 'completed', 'in_progress', 'pending'])

  const doneCheckNode = items[0].children[0]
  const tickSvgs = findAll(doneCheckNode, function (node) { return node.type === 'svg' })
  assert.equal(tickSvgs.length, 1, 'a completed marker carries one SVG tick, not a text glyph')
  assert.equal(tickSvgs[0].props.viewBox, '0 0 24 24')
  assert.equal(tickSvgs[0].props.stroke, 'currentColor')
  assert.equal(tickSvgs[0].props.strokeLinecap, 'round')
  assert.equal(tickSvgs[0].props.strokeLinejoin, 'round')
  const tickPaths = findAll(doneCheckNode, function (node) { return node.type === 'path' })
  assert.equal(tickPaths.length, 1)
  assert.equal(tickPaths[0].props.d, 'M20 6 9 17l-5-5',
    'the tick is the standard stroked check path, centred by the flex marker')
  assert.ok(!flat(tree).includes('✓'), 'no font-glyph tick survives anywhere in the card')
  assert.ok(!flat(tree).includes('◐') && !flat(tree).includes('○'),
    'the pending/live markers are CSS geometry, not glyphs either')

  const allDone = render('todo_write', settled('todo_write', {
    todos: [{ content: 'Step 1', status: 'completed' }, { content: 'Step 2', status: 'completed' }],
  }, ['Updated todo list: 0 pending, 0 in progress, 2 completed.']))
  assert.equal(byClass(allDone, 'dct-tool-progress-track').length, 0,
    'even a finished plan keeps its header bare')
  assert.equal(findAll(allDone, hasProp(TOOL_STATUS_ATTR)).length, 0)

  const empty = render('todo_write', settled('todo_write', { todos: [] }, ['Updated todo list: 0 pending, 0 in progress, 0 completed.']))
  assert.equal(byClass(empty, 'dct-tool-progress-track').length, 0, 'an empty plan draws no meter either')

  const refined = buildCssFor(sanitize({}))
  assert.ok(!refined.includes('.dct-tool-progress'), 'no progress-meter CSS ships any more')
  const doneCheck = refined.slice(
    refined.indexOf('.dct-todo-item[data-status="completed"] .dct-todo-check {'),
    refined.indexOf('.dct-todo-item[data-status="in_progress"] .dct-todo-check {'),
  )
  assert.ok(doneCheck.includes('background: var(--dsw-alias-state-success-primary)'),
    'completed markers are filled discs')
  const liveCheck = refined.slice(
    refined.indexOf('.dct-todo-item[data-status="in_progress"] .dct-todo-check {'),
    refined.indexOf('@keyframes dct-todo-pulse'),
  )
  assert.ok(liveCheck.includes('radial-gradient'), 'the in-progress marker carries a centre dot')
  assert.ok(liveCheck.includes('animation: dct-todo-pulse'), 'the in-progress marker breathes gently')
  const doneTextAt = refined.indexOf('.dct-todo-item[data-status="completed"] .dct-todo-text {')
  const doneText = refined.slice(doneTextAt, refined.indexOf('.dct-todo-item[data-status="in_progress"] .dct-todo-text {'))
  assert.ok(doneText.includes('text-decoration: line-through'), 'completed steps are struck through')
  const liveTextAt = refined.indexOf('.dct-todo-item[data-status="in_progress"] .dct-todo-text {')
  const liveText = refined.slice(liveTextAt, refined.indexOf('@media (prefers-reduced-motion: reduce)', liveTextAt))
  assert.ok(liveText.includes('color: var(--dsw-alias-label-primary)'), 'the live step reads first')
  assert.ok(liveText.includes('font-weight: 600'))
})

test('send_message renders a message envelope with one recipient capsule', function () {
  const tree = render('send_message', settled('send_message', { agent: 'reviewer', message: 'Please review the diff' }, ['message delivered to agent reviewer']))
  assert.ok(flat(tree).includes('发送消息'))
  assert.ok(flat(tree).includes('reviewer'))
  assert.ok(flat(tree).includes('Please review the diff'))
  assert.equal(findAll(tree, hasProp(TOOL_STATUS_ATTR)).length, 1)
  assert.equal(flat(findAll(tree, hasProp(TOOL_STATUS_ATTR))[0]), '收件人 reviewer · 已送达')
  assert.equal(findAll(tree, hasProp(TOOL_RESPOND_ATTR)).length, 0,
    'a recognised receipt leaves no bare output behind')
  assert.ok(!flat(tree).includes('message delivered to agent'))
})

test('send_message reads agent_id and collapses a JSON receipt into the capsule', function () {
  const tree = render('send_message', settled('send_message', { agent_id: 'worker-7', message: 'hi' }, ['{"status":"queued"}']))
  assert.equal(flat(findAll(tree, hasProp(TOOL_STATUS_ATTR))[0]), '收件人 worker-7 · 已排队')
  assert.equal(findAll(tree, hasProp(TOOL_RESPOND_ATTR)).length, 0)
  assert.ok(!flat(tree).includes('{"status"'), 'raw receipt JSON must never render')

  const accepted = render('send_message', settled('send_message', { target: 'lead', message: 'go' }, ['{"status":"accepted"}']))
  assert.equal(flat(findAll(accepted, hasProp(TOOL_STATUS_ATTR))[0]), '收件人 lead · 已受理')
})

test('send_message shows an error reply as bare output', function () {
  const tree = render('send_message', settled('send_message', { agent: 'reviewer', message: 'hi' }, ['channel closed'], { isError: true }))
  const output = findAll(tree, hasProp(TOOL_RESPOND_ATTR))
  assert.equal(output.length, 1)
  assert.equal(flat(output[0]), 'channel closed')
  assert.equal(flat(findAll(tree, hasProp(TOOL_STATUS_ATTR))[0]), '收件人 reviewer')
})

test('web_search renders answers and sources from presentation metadata', function () {
  const tree = render('web_search', settled('web_search', { queries: ['harness release'] }, ['answer text'], {
    meta: {
      answer: 'The release is available.',
      sources: [{ url: 'https://example.com/release', title: 'Release notes', snippet: 'Version 1.0' }],
      truncated: false,
    },
  }))
  assert.ok(flat(tree).includes('The release is available.'))
  assert.ok(flat(tree).includes('Release notes'))
  const links = findAll(tree, function (node) {
    return node.type === 'a' && node.props.href === 'https://example.com/release'
  })
  assert.equal(links.length, 1)
})

test('a preparing call reads the streaming argument view before argsRaw exists', function () {
  const preparing = {
    phase: 'preparing',
    callId: 'call-2',
    name: 'bash',
    args: {
      has(key) { return key === 'command' || key === 'description' },
      complete(key) { return key === 'description' },
      text(key) { return key === 'command' ? 'echo partial' : key === 'description' ? 'Streaming description' : undefined },
      value(key) { return key === 'description' ? 'Streaming description' : undefined },
    },
    subCalls: [],
  }
  const tree = render('bash', preparing)
  assert.ok(flat(tree).includes('Streaming description'))
  assert.ok(flat(tree).includes('echo partial'))
})

test('the registry is exactly the whitelist; every other tool keeps the host view', function () {
  const entries = createToolViewEntries({ React: fakeReact() })
  const keys = entries.map(function (entry) { return entry.key })
  assert.deepEqual(keys, [
    'edit', 'write', 'bash', 'pwsh', 'grep', 'glob', 'send_message',
    'web_search', 'web_fetch', 'todo_write',
  ])
  // The tools an earlier generic fall-through used to shadow at priority -1:
  // their native structured views (highlighting, menus, task detail) must
  // never be claimed again by a catch-all registration.
  for (const key of [
    'read', 'read_image', 'apply_patch', 'ask_user_question',
    'subagent', 'subagent_fork', 'wait_agent', 'list_agents', 'interrupt_agent',
    'office_render', 'office_convert', 'office_recalculate', 'lsp',
    'terminal_open', 'terminal_read', 'job_list', 'schedule_create',
    'create_goal', 'spawn_teammate', 'team_task_create',
  ]) {
    assert.ok(!keys.includes(key), 'must stay native: ' + key)
  }
  assert.equal(new Set(keys).size, keys.length, 'no duplicate slot registrations')
})

test('inspect survives a card with no request (empty command)', function () {
  let calls = 0
  const inspect = function () { calls += 1 }
  const tree = render('bash', settled('bash', {}, ['oops\n[exit code: 1]']), { inspect })
  assert.equal(findAll(tree, hasProp(TOOL_REQUEST_ATTR)).length, 0, 'no request card was rendered')
  const buttons = findAll(tree, hasProp('data-dct-tool-inspect'))
  assert.equal(buttons.length, 1, 'the trajectory entrance must not vanish with the request')
  buttons[0].props.onClick()
  assert.equal(calls, 1)
  const actions = findAll(tree, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-actions dct-tool-body-actions'
  })
  assert.equal(actions.length, 1, 'the fallback inspect lives in the body corner')
})

test('a long bare output folds at 25 lines behind a frameless expander', function () {
  const lines = []
  for (let i = 0; i < 30; i += 1) lines.push('line ' + i)
  const block = settled('bash', { command: 'npm test', description: 'Tests' }, [lines.join('\n') + '\n[exit code: 0]'])
  const tree = render('bash', block)
  const output = findAll(tree, hasProp(TOOL_RESPOND_ATTR))
  assert.equal(output.length, 1)
  assert.ok(flat(output[0]).includes('line 24'), 'the head is shown')
  assert.ok(!flat(output[0]).includes('line 29'), 'the tail is folded away')
  const toggles = findAll(tree, hasProp('data-dct-tool-output-toggle'))
  assert.equal(toggles.length, 1)
  assert.equal(flat(toggles[0]), '展开其余 5 行')
  assert.equal(toggles[0].props['aria-expanded'], false)
  assert.equal(typeof toggles[0].props.onClick, 'function')

  const open = render('bash', block, { reactFactory: fakeReactOpen })
  assert.ok(flat(findAll(open, hasProp(TOOL_RESPOND_ATTR))[0]).includes('line 29'),
    'the open state renders the whole output')
  const openToggle = findAll(open, hasProp('data-dct-tool-output-toggle'))[0]
  assert.equal(flat(openToggle), '收起')
  assert.equal(openToggle.props['aria-expanded'], true)

  const short = render('bash', settled('bash', { command: 'echo hi', description: 'Hi' }, ['hi']))
  assert.equal(findAll(short, hasProp('data-dct-tool-output-toggle')).length, 0,
    'short output gets no expander')
})

test('the copy tooltip follows the copied tick', function () {
  const block = settled('bash', { command: 'echo hi', description: 'Hi' }, ['hi'])
  const idle = render('bash', block)
  const idleButton = findAll(idle, hasProp('data-dct-tool-copy'))[0]
  assert.equal(idleButton.props.title, '复制命令')
  const copied = render('bash', block, { reactFactory: fakeReactCopied })
  const copiedButton = findAll(copied, hasProp('data-dct-tool-copy'))[0]
  assert.equal(copiedButton.props.title, '已复制')
  assert.equal(copiedButton.props['aria-label'], '复制命令', 'the accessible name stays stable')
})

test('a long workdir demotes into the request card; a short one stays in the header', function () {
  const longWorkdir = 'C:/a/very/long/' + 'segment/'.repeat(6) + 'project'
  assert.ok(longWorkdir.length > 48)
  const tree = render('bash', settled('bash', { command: 'echo hi', description: 'Check', workdir: longWorkdir }, ['hi']))
  assert.equal(findAll(tree, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-summary'
  }).length, 0, 'the long path must not sit in the header row')
  const demoted = findAll(tree, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-workdir'
  })
  assert.equal(demoted.length, 1)
  assert.equal(flat(demoted[0]), longWorkdir)

  const short = render('bash', settled('bash', { command: 'echo hi', description: 'Check', workdir: 'src' }, ['hi']))
  const summary = findAll(short, function (node) {
    return node.props !== undefined && node.props.className === 'dct-tool-summary'
  })
  assert.equal(flat(summary[0]), 'src')
})

test('the tool-card rules follow the refine switch and are absent when disabled', function () {
  const refined = buildCssFor(sanitize({}))
  assert.ok(refined.includes('[data-cds-tool-owned]'))
  assert.ok(refined.includes('.dct-tool-request'))
  assert.ok(refined.includes('[data-tool="bash"] [data-terminal]'))
  const plain = buildCssFor(sanitize({ refine: false }))
  assert.ok(!plain.includes('[data-cds-tool-owned]'), 'refine=false must release the card rules with the views')
  assert.ok(!plain.includes('[data-tool="bash"] [data-terminal]'), 'the 18px terminal fix belongs to the component half')
})

test('the request card uses the unified card surface, border and radius', function () {
  const refined = buildCssFor(sanitize({}))
  const requestStart = refined.indexOf('.dct-tool-request {')
  assert.ok(requestStart >= 0, 'the request card rule exists')
  const requestRule = refined.slice(
    requestStart,
    refined.indexOf('.dct-tool-request[data-inspect]', requestStart),
  )
  assert.ok(requestRule.includes('border: .5px solid var(--dsw-alias-border-l2);'),
    'the request card uses the unified .5px border directly')
  assert.ok(requestRule.includes('border-radius: var(--dsw-radius-lg);'),
    'the request card uses the unified large radius token directly')
  assert.ok(requestRule.includes('background: var(--cds-card-surface,'),
    'the request card uses the unified card surface directly')
  assert.ok(!requestRule.includes('color-mix'),
    'the request card no longer mixes the card surface with the label colour')
  assert.ok(!refined.includes('.dct-tool-request::after'),
    'the double inset hairline ::after must not stack under the .5px border')
})

test('the native read card gets four-sided breathing room (no owned read view)', function () {
  const refined = buildCssFor(sanitize({}))
  assert.ok(refined.includes('[data-conversation-content] [data-slot="tool.call.toolview"] [class*="_bodyWrap"] > [data-read]'))
  const outerRule = refined.slice(
    refined.indexOf('[data-conversation-content] [data-slot="tool.call.toolview"] [class*="_bodyWrap"] > [data-read] {'),
    refined.indexOf('[data-conversation-content] [data-slot="tool.call.toolview"] [class*="_bodyWrap"] > [data-read] {') + 160,
  )
  assert.ok(outerRule.includes('padding: 0 !important'), 'outer [data-read] wrapper must defeat the 6-class :not() selector')
  assert.ok(refined.includes('[data-slot="tool.call.toolview"] [data-read] > [class*="_body_"]'))
  assert.ok(refined.includes('padding: 8px 14px 10px 10px !important'), 'the inner body owns balanced padding alone')
  assert.ok(refined.includes('[data-slot="tool.call.toolview"] [data-read] [class*="_line_"]'))
  assert.ok(refined.includes('line-height: 18px'), 'the leading relaxes from 16px to 18px')
  assert.ok(refined.includes('[data-slot="tool.call.toolview"] [data-read] [class*="_gutter_"]'))
  assert.ok(refined.includes('font-variant-numeric: tabular-nums'))
  assert.ok(refined.includes('[data-slot="tool.call.toolview"] [data-read] [class*="_expand_"]'))
  assert.ok(refined.includes('calc(var(--dsl-read-gutter) + 12px)'))
})

test('a failed native read header line is red, inside refine only', function () {
  const refined = buildCssFor(sanitize({}))
  assert.ok(refined.includes('[data-tool="read"][data-state="error"] [data-disclosure-row]'),
    'the native read failure header takes the error colour')
  assert.ok(refined.includes('[data-tool="read_image"][data-state="error"] [data-disclosure-row]'),
    'read_image shares the read-family row, so it shares the rule')
  const ruleStart = refined.indexOf('[data-slot="tool.call.toolview"] [data-tool="read"][data-state="error"] [data-disclosure-row],')
  const rule = refined.slice(ruleStart, refined.indexOf('}', ruleStart))
  assert.ok(rule.includes('color: var(--dsw-alias-state-error-primary) !important;'),
    'the whole header line — title, separator, summary — is the error token')
  const plain = buildCssFor(sanitize({ refine: false }))
  assert.ok(!plain.includes('[data-tool="read"][data-state="error"]'),
    'refine=false releases the native read header with the rest of the component half')
})

test('the header title stays bounded and the summary yields first; body-actions wins cascade', function () {
  const refined = buildCssFor(sanitize({}))
  const titleRule = refined.slice(refined.indexOf('.dct-tool-title {'), refined.indexOf('.dct-tool-summary {'))
  assert.ok(titleRule.includes('flex: 0 1 auto'), 'long titles without summary shrink cleanly inside the header')
  assert.ok(titleRule.includes('min-width: 0'))
  assert.ok(!titleRule.includes('flex: none'), 'flex: none overflows long Bash titles past the header')
  const summaryRule = refined.slice(refined.indexOf('.dct-tool-summary {'), refined.indexOf('.dct-tool-status {'))
  assert.ok(summaryRule.includes('flex: 0 10000 auto'), 'summary stays compact beside the title so capsules sit uniformly')
  assert.ok(summaryRule.includes('min-width: 0'), 'the summary may actually shrink to ellipsise')
  assert.ok(refined.indexOf('.dct-tool-actions.dct-tool-body-actions {') > refined.indexOf('.dct-tool-actions {'),
    'body-actions must appear after .dct-tool-actions to win the cascade')
})
