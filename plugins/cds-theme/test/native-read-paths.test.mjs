import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createNativeReadPathMarker, parseReadErrorPath } from '../client/src/native-read-paths.js'

class Element {
  constructor(tag = 'div', attrs = {}, text = '') {
    this.tagName = tag.toUpperCase(); this.attrs = { ...attrs }; this.textContent = text
    this.children = []; this.parentElement = null; this.nodeType = 1
  }
  append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node) } return this }
  hasAttribute(k) { return Object.hasOwn(this.attrs, k) }
  getAttribute(k) { return this.attrs[k] ?? null }
  setAttribute(k, v) { this.attrs[k] = v }
  removeAttribute(k) { delete this.attrs[k] }
  get isConnected() { return this.closest('body') !== null }
  matches(s) {
    const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(s)
    return m ? this.hasAttribute(m[1]) && (m[2] === undefined || this.getAttribute(m[1]) === m[2]) : this.tagName === s.toUpperCase()
  }
  closest(s) { for (let e = this; e; e = e.parentElement) if (e.matches(s)) return e; return null }
  querySelectorAll(s) { return this.children.flatMap(e => [...(e.matches(s) ? [e] : []), ...e.querySelectorAll(s)]) }
  querySelector(s) { return this.querySelectorAll(s)[0] || null }
}
const el = (...args) => new Element(...args)

const ERROR_LINE = 'Error: cannot read "C:\\work\\src\\a.js": not found'

function readRow(state, headerText, bodyText) {
  const head = el('button', { 'data-disclosure-row': '' })
  const title = el('span', {}, 'Read')
  const summary = el('span', {}, '').append(el('span', {}, headerText))
  head.append(title, summary)
  const root = el('div', { 'data-tool': 'read', 'data-state': state })
  const io = el('span', { 'data-error': '' }, bodyText === undefined ? '' : bodyText)
  root.append(head, el('div', {}, '').append(io))
  return { root, head, summaryText: summary.children[0], io }
}

function setup(getCwd) {
  const body = el('body')
  const flow = el('div', { 'data-conversation-content': '' })
  const slot = el('div', { 'data-slot': 'tool.call.toolview' })
  body.append(flow.append(slot))
  let pending = null
  const doc = {
    body,
    querySelectorAll: s => body.querySelectorAll(s),
    defaultView: {
      MutationObserver: class { constructor(fn) { this.fn = fn } observe() {} disconnect() {} },
      requestAnimationFrame(fn) { pending = fn; return 1 },
      cancelAnimationFrame() { pending = null },
    },
  }
  return {
    doc, slot,
    marker: createNativeReadPathMarker(doc, { getCwd }),
    flush() { const f = pending; pending = null; f?.() },
  }
}

test('parseReadErrorPath quotes the cannot-read path and degrades cleanly', () => {
  assert.equal(parseReadErrorPath(ERROR_LINE), 'C:\\work\\src\\a.js')
  assert.equal(parseReadErrorPath('failed on "src/b.js" yesterday'), 'src/b.js')
  assert.equal(parseReadErrorPath('no quotes here'), undefined)
  assert.equal(parseReadErrorPath(''), undefined)
  assert.equal(parseReadErrorPath(undefined), undefined)
})

test('a failed read names the file in the header and keeps the error in the body', () => {
  const s = setup(() => 'C:\\work')
  const { root, summaryText, io } = readRow('error', ERROR_LINE, ERROR_LINE)
  s.slot.append(root)
  s.marker.start()
  assert.equal(summaryText.textContent, 'src\\a.js',
    'the header marks which file was read, workspace-relative — the error first line is gone from it')
  assert.equal(io.textContent, 'Error: cannot read "src\\a.js": not found',
    'the expanded body still shows the error, once, with the same short path')
  s.marker.sweep()
  assert.equal(summaryText.textContent, 'src\\a.js', 'a second sweep is a no-op')
  // React re-rendering the original text into the same node is re-shortened.
  summaryText.textContent = ERROR_LINE
  s.marker.sweep()
  assert.equal(summaryText.textContent, 'src\\a.js')
  s.marker.stop()
  assert.equal(summaryText.textContent, ERROR_LINE, 'stop hands the host its exact text back')
  assert.equal(io.textContent, ERROR_LINE)
})

test('a failed read without a known cwd falls back to the file name in the header only', () => {
  const s = setup(() => undefined)
  const { root, summaryText, io } = readRow('error', ERROR_LINE, ERROR_LINE)
  s.slot.append(root)
  s.marker.start()
  assert.equal(summaryText.textContent, 'a.js')
  assert.equal(io.textContent, ERROR_LINE, 'no root, no shortening anywhere else')
  s.marker.stop()
  assert.equal(summaryText.textContent, ERROR_LINE)
})

test('a settled read header relativises rooted paths and keeps outside ones absolute', () => {
  const s = setup(() => 'C:/work')
  const inside = readRow('ok', 'C:\\work\\src\\b.js')
  const outside = readRow('ok', 'C:\\elsewhere\\b.js')
  s.slot.append(inside.root, outside.root)
  s.marker.start()
  assert.equal(inside.summaryText.textContent, 'src\\b.js',
    'mixed separator spellings still relativise (the host prefix test misses them)')
  assert.equal(outside.summaryText.textContent, 'C:\\elsewhere\\b.js',
    'outside the workspace the absolute path stays')
  s.marker.stop()
  assert.equal(inside.summaryText.textContent, 'C:\\work\\src\\b.js')
})

test('rows that are not native reads are never touched', () => {
  const s = setup(() => 'C:\\work')
  const bash = el('div', { 'data-tool': 'bash', 'data-state': 'error' })
  const head = el('button', { 'data-disclosure-row': '' }, '')
  const summary = el('span', {}, ERROR_LINE)
  head.append(summary)
  bash.append(head)
  s.slot.append(bash)
  s.marker.start()
  assert.equal(summary.textContent, ERROR_LINE, 'only read / read_image rows are rewritten')
  s.marker.stop()
})
