/**
 * The shared tool-card shell: one unframed disclosure row, one inset request
 * card, and bare flowing output.
 *
 * WHY A SHELL. Every tool the theme takes over must look like the same object.
 * The reference (Claude Code desktop) draws a tool call as three separate
 * pieces, not one boxed panel:
 *
 *   1. a plain header row: while running, an in-flow spinner sits in the
 *      chevron's seat instead of the chevron; once settled the chevron
 *      returns. Then one summary sentence, an optional slim progress meter,
 *      and at most one status capsule;
 *   2. a small rounded request card holding the command / pattern / envelope;
 *   3. the result as bare text on the conversation canvas — no label, no frame,
 *      no divider.
 *
 * The host's `TerminalBlock` instead wraps command and output in one bordered
 * card, repeats the exit status in two places, and absolutely positions a
 * spinner into a negative gutter. This shell replaces all of that for the
 * tool views the theme owns.
 *
 * DOM CONTRACT (stable hooks the stylesheet and tests use):
 *
 *   div[data-cds-tool-owned][data-tool][data-state][data-expanded]
 *     div[data-cds-tool-head]                 role=button when expandable
 *       span[data-cds-tool-chevron]           only once settled
 *       span[data-cds-tool-spinner]           only while running/preparing,
 *                                             in the chevron's seat
 *       span[data-cds-tool-title]
 *       span[data-cds-tool-summary]           optional
 *       span.dct-tool-progress                optional (todo counts)
 *       span[data-cds-tool-status]            at most one
 *     div[data-cds-tool-body]
 *       div[data-cds-tool-request]            optional
 *       pre/div[data-cds-tool-respond]        optional, folded past 25 lines
 *       div[data-cds-tool-note]               optional
 *
 * When there is no request card the Inspect button is not lost with it: it
 * renders in the body's own top-right corner (`.dct-tool-body-actions`).
 *
 * The copy and inspect controls live INSIDE the request card at `right: 8px`
 * and `right: 34px`, are transparent until the card is hovered or focused, and
 * the card's text reserves a static 52px on the right so revealing them never
 * reflows the request.
 */

/** Marks a card this plugin renders; DOM markers like tool-chrome skip it. */
export const TOOL_CARD_ATTR = 'data-cds-tool-owned'
/** The disclosure header of an owned card. */
export const TOOL_HEAD_ATTR = 'data-cds-tool-head'
/** The inset request card. */
export const TOOL_REQUEST_ATTR = 'data-cds-tool-request'
/** The bare result surface. */
export const TOOL_RESPOND_ATTR = 'data-cds-tool-respond'
/** The header's only status capsule. */
export const TOOL_STATUS_ATTR = 'data-cds-tool-status'

/**
 * Lines of bare text output shown before the frameless expander appears.
 *
 * The response stays borderless at any height; past this many lines a long
 * result (a test run, a wide grep) would otherwise push the rest of the
 * conversation off screen, so only the head is drawn until the reader asks
 * for the remainder.
 */
export const OUTPUT_LINE_LIMIT = 25

/** The copy glyph: the exact two-rect mark the host's banner uses. */
const COPY_GLYPH = {
  width: 12,
  height: 12,
  viewBox: '0 0 16 16',
  fill: 'none',
  strokeWidth: 1,
}

/** The inspect glyph: a box with an arrow leaving its top-right corner. */
const INSPECT_PATH = 'M6.5 2.5H3a.5.5 0 0 0-.5.5v10a.5.5 0 0 0 .5.5h10a.5.5 0 0 0 .5-.5V9.5M9 2.5h4.5V7M13.5 2.5l-7 7'

/**
 * Build the shared shell components for one React instance.
 *
 * @param {object} deps
 * @param {object} deps.React the host React module
 * @returns {{ ToolCard: Function, CopyButton: Function, InspectButton: Function }}
 */
export function createToolCard({ React }) {
  const h = React.createElement

  /**
   * A copy control for a request card.
   *
   * A real component (not a helper call) because it owns `useState` /
   * `useEffect`; calling it as a plain function would change the hook count
   * between renders when the body opens and closes.
   *
   * @param {object} props
   * @param {string} props.text text written to the clipboard
   * @param {string} props.label accessible label
   * @param {string} [props.copiedLabel] tooltip shown while the copied tick shows
   * @returns {object} the button
   */
  function CopyButton({ text, label, copiedLabel }) {
    const [copied, setCopied] = React.useState(false)
    const timer = React.useRef === undefined ? { current: null } : React.useRef(null)
    React.useEffect(function clearOnUnmount() {
      return function clear() {
        if (timer.current !== null) clearTimeout(timer.current)
      }
    }, [])
    const copy = function copy() {
      const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard
      if (clipboard === undefined || typeof clipboard.writeText !== 'function') return
      void clipboard.writeText(text).then(function done() {
        setCopied(true)
        if (timer.current !== null) clearTimeout(timer.current)
        timer.current = setTimeout(function decay() { setCopied(false) }, 1000)
      }, function failed() {})
    }
    return h('button', {
      type: 'button',
      'data-dct-tool-copy': '',
      className: 'dct-tool-action dct-tool-copy',
      'aria-label': label,
      title: copied ? (copiedLabel === undefined ? label : copiedLabel) : label,
      'data-copied': copied ? 'true' : undefined,
      onClick: copy,
    },
    copied
      ? h('svg', Object.assign({}, COPY_GLYPH, { 'aria-hidden': 'true' }),
        h('path', {
          d: 'M3.5 8.5l3 3 6-6',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }))
      : h('svg', Object.assign({}, COPY_GLYPH, { 'aria-hidden': 'true' }),
        h('rect', { x: 1.52075, y: 4.07373, width: 10.3932, height: 10.3932, rx: 2, stroke: 'currentColor' }),
        h('path', {
          d: 'M11.9792 1.53296C13.36 1.53296 14.4792 2.65225 14.4792 4.03296V9.42847C14.4792 10.3756 13.9521 11.1987 13.1755 11.6228V10.3298C13.3652 10.0787 13.4792 9.7674 13.4792 9.42847V4.03296C13.4792 3.20453 12.8077 2.53296 11.9792 2.53296H6.58374C6.27966 2.53301 5.99684 2.6235 5.7605 2.77905H4.42358C4.85652 2.03463 5.66056 1.53304 6.58374 1.53296H11.9792Z',
          fill: 'currentColor',
        })))
  }

  /**
   * The trajectory entrance: a floating glyph to the copy control's left.
   *
   * @param {object} props
   * @param {() => void} props.onInspect the host's callback
   * @param {string} props.label localised accessible label and tooltip
   * @returns {object} the button
   */
  function InspectButton({ onInspect, label }) {
    return h('button', {
      type: 'button',
      'data-dct-tool-inspect': '',
      className: 'dct-tool-action dct-tool-inspect',
      title: label,
      'aria-label': label,
      onClick: onInspect,
    }, h('svg', {
      width: 12,
      height: 12,
      viewBox: '0 0 16 16',
      fill: 'none',
      xmlns: 'http://www.w3.org/2000/svg',
      'aria-hidden': 'true',
    }, h('path', {
      d: INSPECT_PATH,
      stroke: 'currentColor',
      strokeWidth: 1.2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      fill: 'none',
    })))
  }

  /**
   * The in-flow running indicator.
   *
   * It is a normal flex child of the header — never absolutely positioned —
   * so no negative gutter or transformed containing block can push it outside
   * the card while the transcript streams. While a call is still
   * running/preparing it occupies the chevron's seat: the disclosure chevron
   * is not rendered at all until the call settles, instead of the two icons
   * sitting side by side.
   *
   * The glyph is a true SVG arc (the Lucide `loader-circle` geometry: one
   * circular path with round caps, `stroke="currentColor"`), rotated by the
   * stylesheet. A bordered-box ring is four straight border segments mitered
   * at the corners, which at this 14px size rasterises as a faceted polygon
   * instead of a circle; the arc path stays round at any size and the
   * header colour still drives it through `currentColor`.
   *
   * @returns {object} the spinner span
   */
  function RunningSpinner() {
    return h('span', { 'data-cds-tool-spinner': '', className: 'dct-tool-spinner', 'aria-hidden': 'true' },
      h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.5,
        strokeLinecap: 'round',
        'aria-hidden': 'true',
      }, h('path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' })))
  }

  /**
   * One status capsule. Exactly one is rendered per card, in the header.
   *
   * @param {object} props
   * @param {string} props.label visible text
   * @param {string} [props.tone] `neutral | success | warn | error`
   * @returns {object} the capsule
   */
  function StatusPill({ label, tone }) {
    return h('span', {
      'data-cds-tool-status': '',
      'data-tone': tone === undefined ? 'neutral' : tone,
      className: 'dct-tool-status',
    }, label)
  }

  /**
   * A slim inline progress meter for the header: a 56px track whose fill is
   * the completed fraction, plus a tabular count (`2/4`) beside it. It
   * replaces a text capsule (`2/4 done`) for counts, which read as a heavy
   * grey lozenge glued to the title; the meter stays in the header rhythm,
   * remains visible while the card is folded, and scales to any total.
   *
   * @param {object} props
   * @param {number} props.ratio completed fraction, clamped to 0..1
   * @param {string} [props.label] visible count text, also the value text
   * @returns {object} the meter
   */
  function ProgressMeter({ ratio, label }) {
    const raw = typeof ratio === 'number' && Number.isFinite(ratio) ? ratio : 0
    const percent = Math.round(Math.min(1, Math.max(0, raw)) * 100)
    const hasLabel = typeof label === 'string' && label !== ''
    return h('span', { className: 'dct-tool-progress' },
      h('span', {
        className: 'dct-tool-progress-track',
        role: 'progressbar',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': percent,
        'aria-valuetext': hasLabel ? label : undefined,
      }, h('span', { className: 'dct-tool-progress-fill', style: { width: percent + '%' } })),
      hasLabel ? h('span', { className: 'dct-tool-progress-label' }, label) : null)
  }

  /**
   * The full tool card.
   *
   * @param {object} props
   * @param {string} props.toolName wire tool name
   * @param {string} props.title the header sentence
   * @param {string} [props.summary] secondary header text
   * @param {string} props.state preparing | running | ok | error | stopped
   * @param {boolean} props.expanded disclosure state
   * @param {(() => void)|null} props.toggle disclosure toggle
   * @param {boolean} props.expandable whether the head is interactive
   * @param {string} [props.status] status-capsule text
   * @param {string} [props.statusTone] status capsule tone
   * @param {object} [props.progress] inline header meter `{ ratio, label }`
   * @param {object|null} [props.request] request-card content
   * @param {string} [props.copyText] request text for the copy control
   * @param {string|object|null} [props.output] bare output; a string longer
   *   than `OUTPUT_LINE_LIMIT` lines folds behind a frameless expander
   * @param {object|null} [props.note] a prose note under the output
   * @param {(() => void)|undefined} [props.inspect] trajectory callback
   * @param {string} [props.copyLabel] accessible copy label
   * @param {string} [props.copiedLabel] tooltip while the copied tick shows
   * @param {string} [props.inspectLabel] accessible inspect label
   * @param {string} [props.expandLabel] output expander template with `{count}`
   * @param {string} [props.collapseLabel] output expander label once open
   * @returns {object} the card
   */
  function ToolCard(props) {
    // One hook, unconditional: whether the bare text folds depends on the
    // output a later render brings, and the hook count must not.
    const [outputOpen, setOutputOpen] = React.useState(false)
    const state = typeof props.state === 'string' ? props.state : 'ok'
    const running = state === 'running' || state === 'preparing'
    const expanded = props.expanded === true
    const expandable = props.expandable === true
    const activate = expandable && typeof props.toggle === 'function' ? props.toggle : undefined
    const onKeyDown = expandable && typeof props.toggle === 'function'
      ? function onKeyDown(event) {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        props.toggle()
      }
      : undefined
    const request = props.request === undefined ? null : props.request
    const output = props.output === undefined ? null : props.output
    const note = props.note === undefined ? null : props.note
    const requestActions = []
    if (request !== null && typeof props.inspect === 'function') {
      requestActions.push(h(InspectButton, {
        key: 'inspect',
        onInspect: props.inspect,
        label: props.inspectLabel === undefined ? 'Inspect' : props.inspectLabel,
      }))
    }
    if (request !== null && typeof props.copyText === 'string' && props.copyText !== '') {
      requestActions.push(h(CopyButton, {
        key: 'copy',
        text: props.copyText,
        label: props.copyLabel === undefined ? 'Copy' : props.copyLabel,
        copiedLabel: props.copiedLabel,
      }))
    }
    // No request card, no corner controls on it: a call with empty arguments
    // (an empty `command`, say) still needs its trajectory entrance, so the
    // Inspect button moves to the body's own top-right corner instead of
    // disappearing with the card it used to live on.
    const bodyActions = request === null && typeof props.inspect === 'function'
      ? h('span', { key: 'body-actions', className: 'dct-tool-actions dct-tool-body-actions' },
        h(InspectButton, {
          key: 'inspect',
          onInspect: props.inspect,
          label: props.inspectLabel === undefined ? 'Inspect' : props.inspectLabel,
        }))
      : null
    // The bare response folds at OUTPUT_LINE_LIMIT lines. Only a plain string
    // can fold line-wise; a structured node (grouped search hits) is already
    // the caller's own layout and passes through untouched.
    const outputLines = typeof output === 'string' ? output.split('\n') : null
    const lineCount = outputLines === null ? 0
      : outputLines[outputLines.length - 1] === '' ? outputLines.length - 1 : outputLines.length
    const folded = lineCount > OUTPUT_LINE_LIMIT && outputOpen !== true
    const visibleOutput = folded && outputLines !== null
      ? outputLines.slice(0, OUTPUT_LINE_LIMIT).join('\n')
      : output
    const hiddenCount = lineCount - OUTPUT_LINE_LIMIT
    const expandTemplate = props.expandLabel === undefined ? 'Expand remaining {count} lines' : props.expandLabel
    const outputToggle = lineCount > OUTPUT_LINE_LIMIT
      ? h('button', {
        key: 'output-toggle',
        type: 'button',
        'data-dct-tool-output-toggle': '',
        className: 'dct-tool-output-toggle',
        'aria-expanded': outputOpen === true,
        onClick: function toggleOutput() { setOutputOpen(outputOpen !== true) },
      }, outputOpen === true
        ? (props.collapseLabel === undefined ? 'Collapse' : props.collapseLabel)
        : expandTemplate.replace('{count}', String(hiddenCount)))
      : null
    return h('div', {
      [TOOL_CARD_ATTR]: '',
      'data-tool': props.toolName,
      'data-state': state,
      'data-expanded': expanded ? 'true' : 'false',
      className: 'dct-tool',
    },
    h('div', {
      [TOOL_HEAD_ATTR]: '',
      className: 'dct-tool-head' + (expandable ? ' is-expandable' : ''),
      role: expandable ? 'button' : undefined,
      tabIndex: expandable ? 0 : undefined,
      'aria-expanded': expandable ? expanded : undefined,
      onClick: activate,
      onKeyDown,
    },
    running
      ? h(RunningSpinner, { key: 'spinner' })
      : h('span', { key: 'chevron', className: 'dct-tool-chevron', 'aria-hidden': 'true' },
        h('svg', {
          width: 14,
          height: 14,
          viewBox: '0 0 16 16',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
          strokeWidth: 1,
        }, h('path', { d: 'M4 6l4 4 4-4', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' }))),
    h('span', { className: 'dct-tool-title' }, props.title),
    typeof props.summary === 'string' && props.summary !== ''
      ? h('span', { className: 'dct-tool-summary' }, props.summary)
      : null,
    typeof props.progress === 'object' && props.progress !== null
      ? h(ProgressMeter, { key: 'progress', ratio: props.progress.ratio, label: props.progress.label })
      : null,
    typeof props.status === 'string' && props.status !== ''
      ? h(StatusPill, { label: props.status, tone: props.statusTone })
      : null),
    expanded && (request !== null || output !== null || note !== null || bodyActions !== null)
      ? h('div', { className: 'dct-tool-body' },
        bodyActions,
        request !== null
          ? h('div', {
            [TOOL_REQUEST_ATTR]: '',
            className: 'dct-tool-request',
            'data-inspect': typeof props.inspect === 'function' ? '' : undefined,
            'data-copy': typeof props.copyText === 'string' && props.copyText !== '' ? '' : undefined,
          }, request, requestActions.length > 0 ? h('span', { key: 'actions', className: 'dct-tool-actions' }, requestActions) : null)
          : null,
        output !== null && typeof visibleOutput === 'string'
          ? h('pre', { [TOOL_RESPOND_ATTR]: '', className: 'dct-tool-respond' }, visibleOutput)
          : output !== null
            ? h('div', { [TOOL_RESPOND_ATTR]: '', className: 'dct-tool-respond' }, output)
            : null,
        outputToggle,
        note !== null
          ? h('div', { className: 'dct-tool-note' }, note)
          : null)
      : null)
  }

  return { ToolCard, CopyButton, InspectButton, StatusPill, ProgressMeter, RunningSpinner }
}
