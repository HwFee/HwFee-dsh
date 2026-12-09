/**
 * The theme's tool views: a WHITELIST of tools whose protocol has a shape
 * worth drawing in the shared three-part card — unframed header, inset
 * request card, bare output.
 *
 *   - `edit`/`write` the tokenised diff card (`diffview.js`, registered by
 *     the same entries list below);
 *   - `bash`/`pwsh` command + bare output; failure is colour-only (a red
 *     header, no exit-code capsule);
 *   - `grep`/`glob` pattern + grouped hits / path list, searched and hit
 *     paths shown workspace-relative (absolute outside the root);
 *
 * FAILURE IS COLOUR-ONLY across every owned view: the header keeps its
 * normal identification (command, pattern + path, file name) and turns
 * red, and the error sentence itself appears exactly once — in the
 * expanded output. Repeating it in the header truncates it there and
 * duplicates it below.
 *   - `send_message` a lightweight message envelope and a parsed receipt;
 *   - `web_search`/`web_fetch` queries, answer and sources;
 *   - `todo_write` a plan checklist.
 *
 * Everything else keeps the host's own view. That boundary is deliberate:
 * the host's `read` card carries highlighting, real line numbers, a file
 * context menu and copy-the-content; its `office_*`, `subagent*`/`wait_agent`,
 * `lsp`, `terminal_*`, `schedule_*` and sibling cards are structured native
 * views whose information density a generic argument dump would destroy.
 * An earlier generic fall-through claimed all of them at `priority: -1`;
 * it was removed for exactly that regression.
 *
 * The registration keys carry `priority: -1` (low wins) and the theme's locale
 * namespace, exactly like the existing `edit`/`write` view. Their lifecycle is
 * owned by the caller's `slots.inject`, so `enabled && refine` removes every
 * occupant and its stylesheet together.
 */

import { makeT } from './locales.js'
import { createDiffView, displayPath, shortenWorkspacePaths } from './diffview.js'
import { searchRecoveryNotice } from './tool-chrome.js'
import {
  createToolCard,
} from './tool-card.js'
import {
  argBoolean,
  argText,
  argsObject,
  firstLine,
  isSettled,
  isTodoReceipt,
  noteSessionCwd,
  parseExitStatus,
  parseMessageReceipt,
  resultText,
  searchMeta,
  stripAnsi,
  terminalStatusLabel,
  terminalStatusTone,
  todoItems,
  tokenizeShell,
  toolState,
  webMeta,
} from './tool-model.js'

/** Build the complete set of slot entries for one React instance. */
export function createToolViewEntries({ React }) {
  const { ToolCard } = createToolCard({ React })
  const h = React.createElement
  const DiffView = createDiffView({ React })

  /** A labelled value row for a request card. */
  function field(label, value) {
    if (value === undefined || value === null || value === '') return null
    return h('div', { className: 'dct-field' },
      h('span', { className: 'dct-field-label' }, label),
      h('span', { className: 'dct-field-value' }, value))
  }

  /** Render a string output, or null when there is nothing to show. */
  function outputOf(text) {
    return typeof text === 'string' && text !== '' ? text : null
  }

  /**
   * A clickable path button; falls back to plain text without an openFile callback.
   *
   * `label` is the DISPLAY path (workspace-relative when the file sits under
   * the session root); `path` stays the authored absolute form the opener
   * resolves, so shortening the label never moves the click target.
   */
  function pathNode(path, onOpen, line, label) {
    const text = label === undefined ? path : label
    if (typeof onOpen !== 'function') return h('span', { className: 'dct-path' }, text)
    return h('button', {
      type: 'button',
      className: 'dct-path dct-path-button',
      onClick: function open(event) {
        event.stopPropagation()
        if (line === undefined) onOpen(path)
        else onOpen(path, { line })
      },
    }, text)
  }

  // ---------------------------------------------------------------- bash
  function BashView(props) {
    noteSessionCwd(props.cwd)
    const t = makeT(props.t)
    const block = props.block
    const disclosure = props.useDisclosure()
    const state = toolState(block)
    const command = argText(block, 'command') ?? ''
    const description = argText(block, 'description') ?? ''
    const workdir = argText(block, 'workdir') ?? ''
    const background = argBoolean(block, 'run_in_background') === true
    let output = ''
    let exitCode
    let signal
    if (isSettled(block)) {
      // The exit tail is stripped whether or not the host flagged the block
      // as an error: overwriting this with the raw text on `isError` both hid
      // the failure and left the machine tail sitting at the bottom of the
      // bare output. The parsed code drives only the red error state below;
      // it is never rendered as a capsule (the header colour says it).
      const parsed = parseExitStatus(resultText(block))
      output = stripAnsi(parsed.output)
      exitCode = parsed.exitCode
      signal = parsed.signal
    }
    const failed = isSettled(block) && !block.isError
      && ((exitCode !== undefined && exitCode !== 0) || signal !== undefined)
    const effectiveState = state === 'ok' && failed ? 'error' : state
    const status = terminalStatusLabel(t, effectiveState, exitCode, signal, background)
    const title = description !== ''
      ? firstLine(description)
      : command !== ''
        ? firstLine(command)
        : effectiveState === 'running' || effectiveState === 'preparing'
          ? t('tool.bash.running')
          : t('tool.bash.done')
    const expandable = command !== '' || output !== ''
    // A long workdir is demoted from the header summary into the request
    // card's fine-print line: in the header it competes with the title for
    // the same single row and can ellipsise the sentence the card exists
    // to say. A short one stays in the summary, where it is visible folded.
    const longWorkdir = workdir.length > 48
    const request = command === ''
      ? null
      : h('div', { className: 'dct-command-block' },
        longWorkdir ? h('div', { className: 'dct-tool-workdir' }, workdir) : null,
        h('span', { className: 'dct-command-line' },
          h('span', { className: 'dct-prompt', 'aria-hidden': 'true' }, '$'),
          h('code', { className: 'dct-command' }, tokenizeShell(command).map(function (token, index) {
            return h('span', { key: index, 'data-token': token.kind }, token.text)
          }))))
    return h(ToolCard, {
      toolName: props.toolName,
      title,
      summary: longWorkdir ? '' : workdir,
      state: effectiveState,
      expanded: disclosure.expanded === true,
      toggle: disclosure.toggle,
      expandable,
      status,
      statusTone: terminalStatusTone(effectiveState, exitCode, signal),
      request,
      copyText: command,
      output: outputOf(output),
      inspect: props.inspect,
      copyLabel: t('tool.copyCommand'),
      copiedLabel: t('tool.copied'),
      inspectLabel: t('tool.inspect'),
      expandLabel: t('tool.output.expand'),
      collapseLabel: t('tool.output.collapse'),
    })
  }

  // -------------------------------------------------------------- search
  function SearchView(props) {
    noteSessionCwd(props.cwd)
    const t = makeT(props.t)
    const block = props.block
    const disclosure = props.useDisclosure()
    const toolName = props.toolName === 'glob' ? 'glob' : 'grep'
    const pattern = argText(block, 'pattern') ?? ''
    const path = argText(block, 'path') ?? ''
    const include = argText(block, 'include') ?? ''
    const state = toolState(block)
    const meta = searchMeta(block)
    // No match-count capsule on the header line: the grouped hits below
    // carry the result, and a `84 matches` lozenge only squats against the
    // title (the same reasoning that retired the todo `2/4 done` capsule).
    const title = toolName === 'grep' ? t('tool.grep') : t('tool.glob')
    // The searched directory is DISPLAYED workspace-relative (absolute only
    // when it sits outside the root) in the header and the request card
    // alike; the authored path itself is never rewritten anywhere it is
    // acted on — the copy text stays the pattern, and hit paths open their
    // original files.
    const shownPath = displayPath(path, props.cwd)
    const summary = [pattern, shownPath].filter(Boolean).join(' · ')
    const request = h('div', { className: 'dct-search-request' },
      h('div', { className: 'dct-search-pattern' },
        h('span', { className: 'dct-request-label' }, t('tool.search.pattern')),
        h('code', {}, pattern)),
      field(t('tool.search.path'), shownPath),
      field(t('tool.search.include'), include))
    let output = null
    if (isSettled(block)) {
      if (meta === null) {
        // A failed search has no structured hits, so the error sentence is
        // the output — shown once, here in the body, with its quoted paths
        // shortened to the workspace-relative form. The header keeps the
        // normal pattern/path identification and only turns red.
        output = outputOf(shortenWorkspacePaths(resultText(block), props.cwd))
      } else if (meta.shape === 'matches') {
        const groups = meta.files.map(function (file, fileIndex) {
          return h('div', { key: file.path + fileIndex, className: 'dct-search-file' },
            pathNode(file.path, props.openFile, undefined, displayPath(file.path, props.cwd)),
            h('div', { className: 'dct-search-lines' }, file.matches.map(function (match, index) {
              return h('div', { key: index, className: 'dct-search-line' },
                h('span', { className: 'dct-search-number' }, String(match.lineNumber)),
                h('code', { className: 'dct-search-text' }, match.line))
            })))
        })
        const notice = meta.truncated ? searchRecoveryNotice(resultText(block)) : null
        output = h('div', { className: 'dct-search-output' }, groups.length === 0
          ? h('div', { className: 'dct-search-empty' }, t('tool.search.none'))
          : groups, notice === null ? null : h('div', { className: 'dct-search-recovery' }, notice))
      } else {
        output = h('div', { className: 'dct-search-output' }, meta.paths.length === 0
          ? h('div', { className: 'dct-search-empty' }, t('tool.search.none'))
          : h('div', { className: 'dct-search-paths' }, meta.paths.map(function (item, index) {
            return h('div', { key: item + index, className: 'dct-search-path' },
              pathNode(item, props.openFile, undefined, displayPath(item, props.cwd)))
          })))
      }
    }
    return h(ToolCard, {
      toolName: props.toolName,
      title,
      summary,
      state,
      expanded: disclosure.expanded === true,
      toggle: disclosure.toggle,
      expandable: pattern !== '' || output !== null,
      request,
      copyText: pattern,
      output,
      inspect: props.inspect,
      copyLabel: t('tool.copy'),
      copiedLabel: t('tool.copied'),
      inspectLabel: t('tool.inspect'),
      expandLabel: t('tool.output.expand'),
      collapseLabel: t('tool.output.collapse'),
    })
  }

  // ------------------------------------------------------------- message
  function MessageView(props) {
    noteSessionCwd(props.cwd)
    const t = makeT(props.t)
    const block = props.block
    const disclosure = props.useDisclosure()
    const state = toolState(block)
    // The host reads the recipient as target || agent || agent_id; an
    // `agent_id` may also arrive as a number in the raw argument object,
    // which the string-only streaming view cannot answer.
    const known = argsObject(block)
    const knownAgent = known === null || known === undefined ? undefined : known.agent_id
    const agent = argText(block, 'target') ?? argText(block, 'agent') ?? argText(block, 'agent_id')
      ?? (typeof knownAgent === 'number' ? String(knownAgent) : '') ?? ''
    const message = argText(block, 'message') ?? ''
    const settled = isSettled(block)
    // A recognised receipt (accepted / queued JSON, or the delivered
    // sentence) collapses into the one header capsule beside the recipient;
    // the raw JSON never reaches the bare output. Only leftover prose — an
    // error, an unrecognised reply — is rendered as output text.
    const receipt = settled && !block.isError ? parseMessageReceipt(resultText(block)) : null
    const output = receipt !== null
      ? outputOf(receipt.rest)
      : settled ? outputOf(resultText(block)) : null
    const recipient = agent === '' ? '' : t('tool.recipient', { name: agent })
    const receiptLabel = receipt === null || receipt.kind === 'text' ? ''
      : t('tool.message.' + receipt.kind)
    const status = receiptLabel === ''
      ? recipient
      : recipient === '' ? receiptLabel : recipient + ' · ' + receiptLabel
    const request = h('div', { className: 'dct-message-request' },
      h('div', { className: 'dct-message-head' },
        h('span', { className: 'dct-request-label' }, t('tool.message.to')),
        h('span', { className: 'dct-message-target' }, agent === '' ? t('tool.message.unknown') : agent)),
      message === '' ? null : h('div', { className: 'dct-message-body' }, message))
    return h(ToolCard, {
      toolName: props.toolName,
      title: t('tool.sendMessage'),
      summary: firstLine(message),
      state,
      expanded: disclosure.expanded === true,
      toggle: disclosure.toggle,
      expandable: agent !== '' || message !== '' || output !== null,
      status,
      statusTone: state === 'error' ? 'error' : 'neutral',
      request,
      copyText: message,
      output,
      inspect: props.inspect,
      copyLabel: t('tool.copy'),
      copiedLabel: t('tool.copied'),
      inspectLabel: t('tool.inspect'),
      expandLabel: t('tool.output.expand'),
      collapseLabel: t('tool.output.collapse'),
    })
  }

  // ----------------------------------------------------------------- web
  function WebView(props) {
    noteSessionCwd(props.cwd)
    const t = makeT(props.t)
    const block = props.block
    const disclosure = props.useDisclosure()
    const state = toolState(block)
    const toolName = props.toolName === 'web_fetch' ? 'web_fetch' : 'web_search'
    const args = argsObject(block) ?? {}
    const queries = Array.isArray(args.queries)
      ? args.queries.filter(query => typeof query === 'string' && query !== '')
      : []
    const url = typeof args.url === 'string' ? args.url : ''
    const meta = webMeta(block, toolName)
    const status = meta === null
      ? ''
      : meta.kind === 'search'
        ? (meta.sources.length === 1
          ? t('tool.web.sourcesOne', { count: 1 })
          : t('tool.web.sources', { count: meta.sources.length }))
        : String(meta.statusCode)
    const title = toolName === 'web_search' ? t('tool.webSearch') : t('tool.webFetch')
    const summary = toolName === 'web_search' ? queries.join(', ') : url
    let request
    if (toolName === 'web_search') {
      request = h('div', { className: 'dct-web-request' }, queries.map(function (query, index) {
        return h('div', { key: index, className: 'dct-web-query' },
          h('span', { className: 'dct-request-label' }, t('tool.web.query')),
          h('code', {}, query))
      }))
    } else {
      request = h('div', { className: 'dct-web-request' },
        h('div', { className: 'dct-web-url' },
          h('span', { className: 'dct-request-label' }, t('tool.web.url')),
          h('code', {}, url)))
    }
    let output = null
    if (isSettled(block)) {
      if (meta === null) {
        output = outputOf(resultText(block))
      } else if (meta.kind === 'search') {
        const nodes = []
        if (meta.answer !== undefined && meta.answer !== '') {
          nodes.push(h('div', { key: 'answer', className: 'dct-web-answer' }, meta.answer))
        }
        for (let index = 0; index < meta.sources.length; index += 1) {
          const source = meta.sources[index]
          nodes.push(h('div', { key: 'source' + index, className: 'dct-web-source' },
            h('a', {
              className: 'dct-web-source-title',
              href: source.url,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, source.title === undefined || source.title === '' ? source.url : source.title),
            source.snippet === undefined ? null : h('div', { className: 'dct-web-snippet' }, source.snippet)))
        }
        if (nodes.length === 0) nodes.push(h('div', { key: 'empty', className: 'dct-web-empty' }, t('tool.search.none')))
        output = h('div', { className: 'dct-web-output' }, nodes)
      } else {
        output = outputOf(resultText(block))
      }
    }
    return h(ToolCard, {
      toolName: props.toolName,
      title,
      summary,
      state,
      expanded: disclosure.expanded === true,
      toggle: disclosure.toggle,
      expandable: request !== null || output !== null,
      status,
      statusTone: meta !== null && meta.kind === 'fetch' && meta.statusCode >= 400 ? 'error' : 'neutral',
      request,
      copyText: toolName === 'web_search' ? queries.join('\n') : url,
      output,
      inspect: props.inspect,
      copyLabel: t('tool.copy'),
      copiedLabel: t('tool.copied'),
      inspectLabel: t('tool.inspect'),
      expandLabel: t('tool.output.expand'),
      collapseLabel: t('tool.output.collapse'),
    })
  }

  // ---------------------------------------------------------------- todo
  function TodoView(props) {
    noteSessionCwd(props.cwd)
    const t = makeT(props.t)
    const block = props.block
    const disclosure = props.useDisclosure()
    const state = toolState(block)
    const items = todoItems(block)
    // Nothing rides the header line for todos -- no done capsule and no
    // progress meter/count either. The checklist below carries the state
    // (filled ticked discs, a live ring, hollow rings), which reads better
    // than any lozenge or track glued to the title.
    // The marker rings/dot are CSS geometry on `.dct-todo-check`; a completed
    // step additionally carries a real stroked tick (the Lucide `check` path,
    // round caps/joins, `currentColor`), flex-centred in the disc. A text
    // `✓` glyph instead renders whatever the font's tick looks like --
    // heavy, off-centre, and hard to read as anything but a joke at 10px.
    const request = items === null ? null : h('div', { className: 'dct-todo-list' }, items.map(function (item, index) {
      return h('div', { key: index, className: 'dct-todo-item', 'data-status': item.status },
        h('span', { className: 'dct-todo-check', 'aria-hidden': 'true' },
          item.status === 'completed'
            ? h('svg', {
              width: 12,
              height: 12,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 3,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              'aria-hidden': 'true',
            }, h('path', { d: 'M20 6 9 17l-5-5' }))
            : null),
        h('span', { className: 'dct-todo-text' }, item.content))
    }))
    const rawOutput = isSettled(block) ? resultText(block) : ''
    const output = isSettled(block) && (block.isError || !isTodoReceipt(rawOutput))
      ? outputOf(rawOutput)
      : null
    return h(ToolCard, {
      toolName: props.toolName,
      title: t('tool.todo'),
      summary: '',
      state,
      expanded: disclosure.expanded === true,
      toggle: disclosure.toggle,
      expandable: request !== null || output !== null,
      request,
      copyText: items === null ? '' : items.map(item => item.content).join('\n'),
      output,
      inspect: props.inspect,
      copyLabel: t('tool.copy'),
      copiedLabel: t('tool.copied'),
      inspectLabel: t('tool.inspect'),
      expandLabel: t('tool.output.expand'),
      collapseLabel: t('tool.output.collapse'),
    })
  }

  // The whitelist, complete: every key NOT listed here is the host's own
  // view (read, office_*, subagent*, terminal_*, schedule_*, …).
  const entries = []
  const add = function (keys, component) {
    for (const key of keys) entries.push({ key, component })
  }
  add(['edit', 'write'], DiffView)
  add(['bash', 'pwsh'], BashView)
  add(['grep', 'glob'], SearchView)
  add(['send_message'], MessageView)
  add(['web_search', 'web_fetch'], WebView)
  add(['todo_write'], TodoView)
  return entries
}
