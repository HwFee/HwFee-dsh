/**
 * Pure model helpers shared by the theme's tool views.
 *
 * These read the host's frozen tool block at every phase:
 *
 *   - preparing: the block is the call itself and only the streaming `args`
 *     view can answer while the JSON is incomplete;
 *   - start: the block carries both `args` and the finished `argsRaw`;
 *   - result: the block carries `call` (possibly null after a window cut),
 *     `args`, `content`, `isError`, `error` and `meta`.
 *
 * Nothing here executes a tool or re-implements business logic. It only
 * derives display facts: summary text, state, exit status and result text.
 */

/** The call head of a preparing/start block, or the paired call of a result. */
export function callOf(block) {
  if (block === null || typeof block !== 'object') return null
  return Object.prototype.hasOwnProperty.call(block, 'kind') ? block.call ?? null : block
}

/** Whether a block is a settled result node. */
export function isSettled(block) {
  return block !== null && typeof block === 'object' && Object.prototype.hasOwnProperty.call(block, 'kind')
}

/** Parse the call's raw argument JSON, or null while it is incomplete / invalid. */
export function readArguments(argsRaw) {
  if (typeof argsRaw !== 'string' || argsRaw === '') return null
  try {
    const value = JSON.parse(argsRaw)
    return typeof value === 'object' && value !== null && Array.isArray(value) === false ? value : null
  } catch (error) {
    return null
  }
}

/** The parsed argument object for any phase, preferring the streaming view's completed fields. */
export function argsObject(block) {
  const call = callOf(block)
  const raw = readArguments(call?.argsRaw)
  const args = call?.args
  if (args === null || args === undefined || typeof args !== 'object') return raw
  if (raw !== null) return raw
  // A preparing call has no argsRaw yet. Assemble the completed fields the view
  // can answer; `keys` is not published, so read the common schema keys and
  // leave the rest to the caller's own `argText` calls.
  const out = {}
  for (const key of ARG_KEYS) {
    if (typeof args.has === 'function' && args.has(key) && typeof args.complete === 'function' && args.complete(key)) {
      const value = typeof args.value === 'function' ? args.value(key) : undefined
      if (value !== undefined) out[key] = value
    }
  }
  return out
}

const ARG_KEYS = [
  'command', 'description', 'workdir', 'run_in_background',
  'pattern', 'path', 'include', 'queries', 'url',
  'agent', 'agent_id', 'message', 'prompt', 'name', 'subject', 'target',
  'file_path', 'content', 'old_string', 'new_string', 'todos',
]

/** Read one argument as text at any phase. */
export function argText(block, key) {
  const args = callOf(block)?.args
  if (args !== null && args !== undefined && typeof args.text === 'function') {
    const value = args.text(key)
    if (typeof value === 'string') return value
  }
  const object = argsObject(block)
  const value = object === null || object === undefined ? undefined : object[key]
  return typeof value === 'string' ? value : undefined
}

/** Read one argument as a boolean when the value is exactly a boolean. */
export function argBoolean(block, key) {
  const args = callOf(block)?.args
  if (args !== null && args !== undefined && typeof args.value === 'function'
    && typeof args.complete === 'function' && args.complete(key)) {
    const value = args.value(key)
    if (typeof value === 'boolean') return value
  }
  const object = argsObject(block)
  const value = object === null || object === undefined ? undefined : object[key]
  return typeof value === 'boolean' ? value : undefined
}

/**
 * The session workspace root last published by one of the theme's OWN tool
 * views, for the native-row path marker (`native-read-paths.js`).
 *
 * Slot views receive `cwd` in their owner props; DOM markers do not, and the
 * host publishes no cwd attribute. Every owned view therefore notes its
 * `props.cwd` when it renders. The GUI shows one conversation at a time, so
 * the last published root is the visible session's; a conversation whose
 * rows are all native simply never publishes one, and the marker leaves
 * those paths alone rather than guessing a root.
 */
let sessionCwd = ''

/** Remember the workspace root an owned view just rendered against. */
export function noteSessionCwd(cwd) {
  if (typeof cwd === 'string' && cwd !== '') sessionCwd = cwd
}

/** The last workspace root an owned view published, or undefined when none has. */
export function knownSessionCwd() {
  return sessionCwd === '' ? undefined : sessionCwd
}

/** The first line of a text value. */
export function firstLine(text) {
  if (typeof text !== 'string') return ''
  const newline = text.indexOf('\n')
  return newline === -1 ? text : text.slice(0, newline)
}

/** Flatten a settled result's content to display text, mirroring the host. */
export function resultText(block) {
  if (block === null || typeof block !== 'object') return ''
  const parts = []
  for (const part of Array.isArray(block.content) ? block.content : []) {
    if (part !== null && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string') {
      parts.push(part.text)
    } else {
      parts.push(JSON.stringify(part, null, 2))
    }
  }
  if (parts.length === 0 && block.error !== undefined && block.error !== null) {
    parts.push(String(block.error.name ?? 'Error') + ': ' + String(block.error.code ?? ''))
  }
  return parts.join('\n')
}

/** Four-state row state, with a cancelled call reported as stopped. */
export function toolState(block) {
  if (!isSettled(block)) return block !== null && block?.phase === 'preparing' ? 'preparing' : 'running'
  const stopped = typeof block.meta === 'object' && block.meta !== null && !Array.isArray(block.meta) && block.meta.stopped === true
  if (block.error?.code === 'interrupted') return 'stopped'
  if (block.isError || stopped) return 'error'
  return 'ok'
}

/** Shell separators that start a new command word. */
const OPERATORS = ['&&', '||', '|', ';', '>>', '>', '<']

/** Characters that end an unquoted shell word. */
const WORD_BREAK = new Set([' ', '\t', '\n', '|', ';', '>', '<', '"', "'"])

/**
 * Split one shell command into coloured runs.
 *
 * Deliberately small: it recognises quoted strings, redirection/pipes and the
 * three word roles the reference colours — the command name, its flags and its
 * arguments. It does not try to be a shell parser.
 *
 * @param {string} command the command line as the model wrote it
 * @returns {Array<{ text: string, kind: 'plain' | 'command' | 'flag' | 'arg' | 'string' | 'operator' }>}
 */
export function tokenizeShell(command) {
  const tokens = []
  if (typeof command !== 'string' || command === '') return tokens
  let i = 0
  let expectCommand = true
  while (i < command.length) {
    const ch = command[i]
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      const start = i
      while (i < command.length && (command[i] === ' ' || command[i] === '\t' || command[i] === '\n')) i += 1
      tokens.push({ text: command.slice(start, i), kind: 'plain' })
      continue
    }
    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      while (j < command.length) {
        if (quote === '"' && command[j] === '\\') { j += 2; continue }
        if (command[j] === quote) { j += 1; break }
        j += 1
      }
      tokens.push({ text: command.slice(i, j), kind: 'string' })
      i = j
      expectCommand = false
      continue
    }
    const operator = OPERATORS.find(function (candidate) { return command.startsWith(candidate, i) })
    if (operator !== undefined) {
      tokens.push({ text: operator, kind: 'operator' })
      i += operator.length
      expectCommand = true
      continue
    }
    let j = i
    while (j < command.length && !WORD_BREAK.has(command[j])) j += 1
    const word = command.slice(i, j)
    if (expectCommand) {
      tokens.push({ text: word, kind: 'command' })
      expectCommand = false
    } else {
      tokens.push({ text: word, kind: word.startsWith('-') ? 'flag' : 'arg' })
    }
    i = j
  }
  return tokens
}

/**
 * Parse the marker literals owned by the host shell renderer.
 *
 * `parseExitStatus` mirrors `dsh-client-ui-tool`'s function of the same name:
 * a trailing `\n[exit code: N|null]` or `\n[killed by signal: NAME]` is
 * metadata, never output. The metadata is removed here; it is used only to
 * derive the error state (a red header) and is deliberately NOT displayed —
 * the reader asked for colour alone, and the code stays in the trajectory.
 *
 * A git-bash style first line (`[gitbash · C:/…/bash.exe] exit 0`) is also
 * recognised: it is the interpreter banner the model needs but the reader does
 * not, so it is stripped and its exit status joins the same capsule.
 *
 * @param {string} text settled result text
 * @returns {{ output: string, exitCode: number|null|undefined, signal: string|undefined }}
 */
export function parseExitStatus(text) {
  if (typeof text !== 'string') return { output: '', exitCode: undefined, signal: undefined }
  let output = text
  let exitCode
  let signal

  const signalTail = /\n\[killed by signal: ([^\]\n]+)\]\s*$/.exec(output)
  if (signalTail !== null && signalTail[1] !== undefined) {
    output = output.slice(0, signalTail.index)
    signal = signalTail[1]
    return { output, exitCode, signal }
  }
  const exitTail = /\n\[exit code: (-?\d+|null)\]\s*$/.exec(output)
  if (exitTail !== null && exitTail[1] !== undefined) {
    output = output.slice(0, exitTail.index)
    exitCode = exitTail[1] === 'null' ? null : Number(exitTail[1])
    return { output, exitCode, signal }
  }
  // git-bash's own interpreter banner: [gitbash · <path>] exit <n>[ · host|direct...]
  const banner = /^\[[^\]\n]*?\] exit (\d+)(?: · (?:host|direct)(?: \(unsandboxed\))?)?(?:\n|$)/.exec(output)
  if (banner !== null && banner[1] !== undefined) {
    output = output.slice(banner[0].length)
    exitCode = Number(banner[1])
    return { output, exitCode, signal }
  }
  return { output, exitCode: undefined, signal }
}

/**
 * Parse a `send_message` receipt into a concise status plus any real text.
 *
 * The host answers with machine text: a JSON receipt (`{"status":"accepted"}`
 * or `"queued"`) or the plain sentence "message delivered to agent …".
 * Printing that verbatim in the bare output would show the reader JSON.
 * A recognised receipt collapses to its status word in the header capsule;
 * only extra prose (a `message` field, an error string, an unrecognised
 * reply) is handed back as bare output.
 *
 * @param {string} text settled result text
 * @returns {{ kind: 'accepted' | 'queued' | 'delivered' | 'text', rest: string }}
 *          `kind` is 'text' when nothing was recognised; `rest` is the
 *          leftover prose to render bare, or '' when the receipt says all.
 */
export function parseMessageReceipt(text) {
  if (typeof text !== 'string') return { kind: 'text', rest: '' }
  const trimmed = text.trim()
  if (trimmed.startsWith('{')) {
    try {
      const value = JSON.parse(trimmed)
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        const status = typeof value.status === 'string' ? value.status : ''
        const kind = status === 'accepted' || status === 'queued' || status === 'delivered'
          ? status
          : null
        if (kind !== null) {
          const extra = typeof value.message === 'string' && value.message.trim() !== ''
            ? value.message.trim()
            : typeof value.error === 'string' && value.error.trim() !== ''
              ? value.error.trim()
              : ''
          return { kind, rest: extra }
        }
      }
    } catch (error) {
      // Not JSON after all: fall through to the plain-text shapes below.
    }
  }
  if (/^message delivered to agent\b/i.test(trimmed)) return { kind: 'delivered', rest: '' }
  return { kind: 'text', rest: text }
}

/** Remove terminal SGR/CSI escapes before rendering raw text in a plain pre. */
export function stripAnsi(text) {
  return typeof text !== 'string' ? '' : text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
}

/**
 * Format the one status-capsule label for a terminal-like card.
 *
 * FAILURE IS COLOUR-ONLY. A non-zero exit, a null exit or a signal all turn
 * the header red (the `error` state, derived in the view from the same
 * parsed metadata) and nothing more: no capsule repeats the exit code the
 * reader can see in the trajectory. The capsule survives only for facts
 * colour cannot say — that the run is in the background, or that it was
 * stopped rather than finished.
 *
 * `exitCode` and `signal` stay in the signature so callers keep passing the
 * parsed metadata they already compute for the state derivation.
 */
export function terminalStatusLabel(t, state, exitCode, signal, background) {
  if (background === true) return t('tool.bash.background')
  if (state === 'stopped') return t('tool.status.stopped')
  return ''
}

/** The status tone matching a terminal-like label. */
export function terminalStatusTone(state, exitCode, signal) {
  if (state === 'stopped') return 'warn'
  return 'neutral'
}

/** Validate and return the search-card metadata for grep/glob. */
export function searchMeta(block) {
  if (!isSettled(block) || block.isError) return null
  if (typeof block.meta !== 'object' || block.meta === null || Array.isArray(block.meta)) return null
  const meta = block.meta
  if (typeof meta.truncated !== 'boolean' || typeof meta.total !== 'number') return null
  if (meta.shape === 'matches' && Array.isArray(meta.files)) {
    const files = []
    for (const file of meta.files) {
      if (file === null || typeof file !== 'object' || typeof file.path !== 'string' || !Array.isArray(file.matches)) return null
      const matches = []
      for (const match of file.matches) {
        if (match === null || typeof match !== 'object') return null
        if (typeof match.lineNumber !== 'number' || typeof match.line !== 'string') return null
        matches.push({ lineNumber: match.lineNumber, line: match.line })
      }
      files.push({ path: file.path, matches })
    }
    return { shape: 'matches', files, truncated: meta.truncated, total: meta.total }
  }
  if (meta.shape === 'paths' && Array.isArray(meta.paths) && meta.paths.every(path => typeof path === 'string')) {
    return { shape: 'paths', paths: meta.paths.slice(), truncated: meta.truncated, total: meta.total }
  }
  return null
}

/**
 * Validate and return the web-card metadata for `web_search` / `web_fetch`.
 *
 * The raw `presentationMeta` carries no discriminator: a search result is
 * `{ answer?, sources, truncated }`, a fetch is `{ url, statusCode, truncated }`.
 * The wire tool name therefore selects the shape.
 */
export function webMeta(block, toolName) {
  if (!isSettled(block) || block.isError) return null
  if (typeof block.meta !== 'object' || block.meta === null || Array.isArray(block.meta)) return null
  const meta = block.meta
  if (typeof meta.truncated !== 'boolean') return null
  if (toolName === 'web_search') {
    if (!Array.isArray(meta.sources)) return null
    const sources = []
    for (const source of meta.sources) {
      if (source === null || typeof source !== 'object' || typeof source.url !== 'string') return null
      sources.push({
        url: source.url,
        title: typeof source.title === 'string' ? source.title : undefined,
        snippet: typeof source.snippet === 'string' ? source.snippet : undefined,
      })
    }
    return { kind: 'search', answer: typeof meta.answer === 'string' ? meta.answer : undefined, sources, truncated: meta.truncated }
  }
  if (toolName === 'web_fetch') {
    if (typeof meta.url !== 'string' || typeof meta.statusCode !== 'number') return null
    return { kind: 'fetch', url: meta.url, statusCode: meta.statusCode, truncated: meta.truncated }
  }
  return null
}

/** Read the todo items from a `todo_write` call's arguments. */
export function todoItems(block) {
  const object = argsObject(block)
  const todos = object === null || object === undefined ? undefined : object.todos
  if (!Array.isArray(todos)) return null
  const items = []
  for (const item of todos) {
    if (item === null || typeof item !== 'object') return null
    const content = typeof item.content === 'string' ? item.content : undefined
    if (content === undefined) return null
    const status = typeof item.status === 'string' ? item.status : 'pending'
    items.push({ content, status })
  }
  return items
}

/** Whether a settled `todo_write` result is only the host's redundant ack line. */
export function isTodoReceipt(text) {
  return typeof text === 'string' && /^Updated todo list(?::[^\n]*)?$/i.test(text.trim())
}

