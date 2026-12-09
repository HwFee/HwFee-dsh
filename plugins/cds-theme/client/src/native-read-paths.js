/**
 * Workspace-relative paths on the host's NATIVE read rows.
 *
 * WHY THIS EXISTS. The theme deliberately does not own the `read` view —
 * the host card carries highlighting, real line numbers, the file context
 * menu and copy-the-content (see `tool-views.js`). Two host behaviours
 * remain wrong on that card, and both are about PATHS plus FAILURE:
 *
 *   1. A failed read puts the error's first line in the header summary
 *      (`Read · Error: cannot read "C:\…\font-licences.mjs": not found`,
 *      ellipsised) and the same sentence again in the expanded body. The
 *      header must keep its normal job — naming the file that was read —
 *      while the row turns red; the error reason belongs in the body
 *      alone, shown once.
 *   2. The header path is the authored absolute path whenever the host's
 *      own relativiser misses (its prefix test is separator- and
 *      case-sensitive, so `C:/work\…` under a `C:\work` root survives
 *      whole). Files inside the workspace display relative; files outside
 *      it keep their absolute path.
 *
 * WHY A DOM MODULE. A keyed slot occupant owns the row wholesale: returning
 * a card for failures and nothing for successes would blank every good
 * read (keyed election does not fall through to the host entry on null).
 * The slot therefore stays the host's, and this marker — like
 * `diffnumbers.js` — works the DOM. It is the one marker that rewrites
 * TEXT, so it is kept narrow and fully reversible:
 *
 *   - only `read` / `read_image` rows inside the tool-view slot, only the
 *     header summary element and the `[data-error]` body element;
 *   - the deepest element carrying the text is rewritten, never a parent
 *     (a parent rewrite would delete the title and separator with it);
 *   - every rewrite is recorded per node and restored verbatim on stop(),
 *     so disabling the plugin (or `refine`) hands the host its exact
 *     strings back;
 *   - idempotent: a node already showing its shortened form is left alone,
 *     and React re-rendering the original text into it is re-shortened on
 *     the next sweep instead of erroring;
 *   - the workspace root comes from `getCwd` (the last root an owned view
 *     published — see `noteSessionCwd`); without one, a failed read's
 *     header falls back to the bare file name and no other path is touched.
 *
 * @module native-read-paths
 */

import { baseName, displayPath, isAbsolutePath, shortenWorkspacePaths } from './diffview.js'

/** Tools whose native rows this marker shortens. */
const TOOLS = new Set(['read', 'read_image'])

/**
 * The path a `cannot read "…"` error quotes.
 *
 * The host filesystem phrases read failures as
 * `Error: cannot read "<path>": not found`; the quoted segment after
 * `cannot read` is the attempted file. Any other quoted path-like segment
 * (containing a separator) is accepted as a fallback so a reworded error
 * still names its file instead of leaving the header untouched.
 *
 * @param {string} text a header summary or error sentence
 * @returns {string|undefined} the quoted path, or undefined when none is quoted
 */
export function parseReadErrorPath(text) {
  if (typeof text !== 'string' || text === '') return undefined
  const cannot = /cannot read\s+"([^"\n]+)"/i.exec(text)
  if (cannot !== null && cannot[1] !== undefined && cannot[1] !== '') return cannot[1]
  const quoted = /"([^"\n]+)"/g
  let match = quoted.exec(text)
  while (match !== null) {
    const candidate = match[1]
    if (candidate !== undefined && (candidate.includes('/') || candidate.includes('\\'))) return candidate
    match = quoted.exec(text)
  }
  return undefined
}

/** The header label for a failed read: relative inside the workspace, else the file name. */
function errorHeaderDisplay(text, cwd) {
  const path = parseReadErrorPath(text)
  if (path === undefined) return undefined
  if (typeof cwd === 'string' && cwd !== '') {
    const shown = displayPath(path, cwd)
    if (shown !== '') return shown
  }
  const name = baseName(path)
  return name === '' ? undefined : name
}

/** The header label for a settled read: the same path, relativised when rooted. */
function successHeaderDisplay(text, cwd) {
  if (typeof cwd !== 'string' || cwd === '') return undefined
  const trimmed = text.trim()
  if (trimmed === '' || isAbsolutePath(trimmed) === false) return undefined
  const shown = displayPath(trimmed, cwd)
  if (shown === trimmed) return undefined
  return text.replace(trimmed, shown)
}

/**
 * The deepest element under `rootEl` (inclusive) whose text satisfies
 * `predicate`. Walking `children` keeps this off salted class names: the
 * summary rides in nested shimmer spans, and only the innermost one owns
 * the text node worth rewriting.
 */
function deepestWithText(rootEl, predicate) {
  let best = null
  let bestDepth = -1
  const walk = function (node, depth) {
    const text = typeof node.textContent === 'string' ? node.textContent : ''
    if (depth > bestDepth && predicate(text)) {
      best = node
      bestDepth = depth
    }
    for (const child of node.children || []) walk(child, depth + 1)
  }
  walk(rootEl, 0)
  return best
}

/**
 * Own the native read rows' path labels for one plugin lifetime.
 *
 * @param {Document} doc the document to observe
 * @param {object} [options]
 * @param {() => (string|undefined)} [options.getCwd] the session workspace root
 * @param {Function} [options.Observer] MutationObserver implementation (tests inject a fake)
 * @returns {{ start: Function, stop: Function, sweep: Function }}
 */
export function createNativeReadPathMarker(doc, options) {
  const opts = options || {}
  const getCwd = typeof opts.getCwd === 'function' ? opts.getCwd : function () { return undefined }
  const view = doc && doc.defaultView ? doc.defaultView : null
  const ObserverImpl = typeof opts.Observer === 'function' ? opts.Observer
    : view && typeof view.MutationObserver === 'function' ? view.MutationObserver
      : typeof MutationObserver === 'function' ? MutationObserver : null
  let observer = null
  let frame = null
  let started = false
  /** node -> { original, display } for every text node currently rewritten. */
  const tracked = new Map()

  /**
   * Rewrite one node's text to its shortened form, recording the original.
   *
   * @param {Element} node the element owning the text
   * @param {(text: string) => (string|undefined)} compute the shortened form, or undefined to leave it
   */
  function applyTo(node, compute) {
    const current = typeof node.textContent === 'string' ? node.textContent : ''
    const record = tracked.get(node)
    if (record !== undefined && current === record.display) return
    const display = compute(current)
    if (display === undefined || display === '' || display === current) {
      // Nothing to shorten. A record whose original React restored is spent.
      if (record !== undefined && current === record.original) tracked.delete(node)
      return
    }
    tracked.set(node, { original: current, display })
    node.textContent = display
  }

  function connected(node) {
    try { return node.isConnected !== false } catch (error) { return false }
  }

  function sweep() {
    if (!started || !doc || typeof doc.querySelectorAll !== 'function') return
    let cwd
    try { cwd = getCwd() } catch (error) { cwd = undefined }
    for (const root of doc.querySelectorAll('[data-tool]')) {
      if (typeof root.getAttribute !== 'function') continue
      if (!TOOLS.has(root.getAttribute('data-tool'))) continue
      if (typeof root.closest !== 'function') continue
      if (!root.closest('[data-slot="tool.call.toolview"]')) continue
      if (!root.closest('[data-conversation-content]')) continue
      const failed = root.getAttribute('data-state') === 'error'
      const head = typeof root.querySelector === 'function'
        ? root.querySelector('[data-disclosure-row]')
        : null
      if (head !== null && head !== undefined) {
        if (failed) {
          // The header shows the error's first line where the file belongs:
          // swap it for the file, and let the red error styling (host class,
          // themed tokens) carry the failure. The reason stays in the body.
          const node = deepestWithText(head, function (text) {
            return parseReadErrorPath(text) !== undefined
          })
          if (node !== null) {
            applyTo(node, function (text) { return errorHeaderDisplay(text, cwd) })
          }
        } else {
          const node = deepestWithText(head, function (text) {
            return isAbsolutePath(text.trim())
          })
          if (node !== null) {
            applyTo(node, function (text) { return successHeaderDisplay(text, cwd) })
          }
        }
      }
      if (failed && typeof root.querySelector === 'function') {
        // The expanded error sentence keeps its wording; only the quoted
        // workspace prefix shortens, to the same form the header shows.
        const body = root.querySelector('[data-error]')
        if (body !== null && body !== undefined && (body.children || []).length === 0
          && typeof body.textContent === 'string') {
          applyTo(body, function (text) {
            if (typeof cwd !== 'string' || cwd === '') return undefined
            const shown = shortenWorkspacePaths(text, cwd)
            return shown === text ? undefined : shown
          })
        }
      }
    }
    for (const node of [...tracked.keys()]) {
      if (!connected(node)) tracked.delete(node)
    }
  }

  function schedule() {
    if (!started || frame !== null) return
    if (view && typeof view.requestAnimationFrame === 'function') {
      frame = view.requestAnimationFrame(function () { frame = null; sweep() })
      return
    }
    frame = setTimeout(function () { frame = null; sweep() }, 0)
  }

  function cancelFrame() {
    if (frame === null) return
    if (view && typeof view.requestAnimationFrame === 'function'
      && typeof view.cancelAnimationFrame === 'function') {
      view.cancelAnimationFrame(frame)
    } else {
      clearTimeout(frame)
    }
    frame = null
  }

  return {
    start() {
      if (started || !doc || !doc.body) return
      started = true
      sweep()
      if (ObserverImpl && typeof ObserverImpl === 'function') {
        observer = new ObserverImpl(function () { schedule() })
        observer.observe(doc.body, { childList: true, subtree: true, characterData: true })
      }
    },
    stop() {
      if (!started) return
      started = false
      if (observer) { observer.disconnect(); observer = null }
      cancelFrame()
      // Hand every rewritten node its exact original text back.
      for (const [node, record] of tracked) {
        if (connected(node)) {
          try { node.textContent = record.original } catch (error) { /* detached mid-teardown */ }
        }
      }
      tracked.clear()
    },
    sweep,
  }
}
