/**
 * The blank-session backdrop: the vendored ocean's click-lure physics, the
 * structural mount, the phase gate, the pointer listeners, reduced motion, and
 * cleanup.
 *
 * The fake DOM mirrors the shape this module is written against — the
 * conversation body from `docs/host-hooks.md:83-87`:
 *
 *   div[data-conversation-content][data-content-phase="hero"]   ← layer mounts here
 *   └ div[data-conversation-scroll]
 *      └ div[data-composer-seat] > (greeting + composer card)
 *
 * The fake 2D context records calls instead of rasterising. That is enough to
 * assert that a frame paints and that the main canvas is never stroked, without
 * pretending to be a canvas implementation.
 *
 * The lure tests drive the real `World` from `client/src/sharks/world.js`:
 * "the click is a bearing, not a destination" is a physics assertion, not a
 * screenshot.
 *
 *   node test/ocean.test.mjs
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  OCEAN_ATTR, CONTENT_ANCHOR, SCROLL_ANCHOR, PHASE_ATTR, HERO_PHASE,
  SHARK_SPECS, TUNING, FALLBACK_PALETTE,
  parseInk, readPalette, findHeroHost, createHeroOcean,
} from '../client/src/ocean.js'
import { World } from '../client/src/sharks/world.js'
import { buildCssFor } from '../client/src/styles.js'
import { sanitize, DEFAULT_STATE, WHALE_INKS } from '../client/src/constants.js'
import { HUE_PERIOD_S, WHALE_BASE, whaleInkColor, whaleCss } from '../client/src/whaleInk.js'
import { en, zh } from '../client/src/locales.js'
import { createPanel } from '../client/src/panel.js'

// ------------------------------------------------------------- fake DOM

const ATTR = /^\[([A-Za-z0-9-]+)(?:="([^"]*)")?\]$/

class FakeElement {
  constructor(tag, attrs) {
    this.tagName = String(tag === undefined ? 'div' : tag).toUpperCase()
    this.attrs = attrs || {}
    this.children = []
    this.parentNode = null
    this.nodeType = 1
    this.listeners = []
    this.width = 0
    this.height = 0
    this.rect = { left: 0, top: 0, width: 0, height: 0 }
    this.context = null
    this.contextCalls = []
  }

  insertBefore(node, reference) {
    if (node.parentNode) node.parentNode.removeChild(node)
    const index = reference === null || reference === undefined
      ? this.children.length
      : this.children.indexOf(reference)
    this.children.splice(index < 0 ? this.children.length : index, 0, node)
    node.parentNode = this
    return node
  }

  appendChild(node) {
    return this.insertBefore(node, null)
  }

  removeChild(node) {
    const index = this.children.indexOf(node)
    if (index >= 0) this.children.splice(index, 1)
    node.parentNode = null
    return node
  }

  get firstChild() {
    return this.children.length > 0 ? this.children[0] : null
  }

  /** Real DOM exposes both; `parentNode` alone would hide a real code path. */
  get parentElement() {
    return this.parentNode
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name)
  }

  getAttribute(name) {
    return this.hasAttribute(name) ? String(this.attrs[name]) : null
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value)
  }

  removeAttribute(name) {
    delete this.attrs[name]
  }

  addEventListener(type, handler) {
    this.listeners.push({ type, handler })
  }

  removeEventListener(type, handler) {
    this.listeners = this.listeners.filter(function (entry) {
      return !(entry.type === type && entry.handler === handler)
    })
  }

  dispatch(type, event) {
    for (const entry of this.listeners) {
      if (entry.type === type) entry.handler(event)
    }
  }

  getBoundingClientRect() {
    // REPLACED-ELEMENT SEMANTICS. A real `<canvas>` reports its intrinsic size —
    // the `width`/`height` ATTRIBUTES, i.e. the bitmap dimensions — when CSS does
    // not pin its box. Modelling that here is what makes the runaway feedback
    // loop visible to a test: measure → multiply by dpr → write back → measure
    // larger. `cssBox` stands in for a stylesheet that pins the box (our
    // `width: 100%; height: 100%`); when it is set, CSS wins over the attributes,
    // exactly as it does in the browser.
    if (this.tagName === 'CANVAS' && this.cssBox === undefined) {
      return Object.assign({}, this.rect, {
        width: this.width || 300,
        height: this.height || 150,
      })
    }
    return this.rect
  }

  getContext(kind) {
    if (kind !== '2d') return null
    if (this.context === null) {
      const owner = this
      const record = function (name) {
        return function () {
          owner.contextCalls.push([name].concat(Array.prototype.slice.call(arguments)))
        }
      }
      this.context = {
        // Paint state the module sets; the recorder is only for calls.
        globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
        textAlign: '', textBaseline: '',
        shadowBlur: 0, shadowColor: '',
        save: record('save'),
        restore: record('restore'),
        translate: record('translate'),
        rotate: record('rotate'),
        clearRect: record('clearRect'),
        fillRect: record('fillRect'),
        fillText: function (text, x, y) {
          owner.contextCalls.push(['fillText', text, x, y, this.globalAlpha, this.fillStyle])
        },
        drawImage: record('drawImage'),
        beginPath: record('beginPath'),
        moveTo: record('moveTo'),
        lineTo: record('lineTo'),
        stroke: record('stroke'),
        fill: record('fill'),
        setTransform: record('setTransform'),
      }
    }
    return this.context
  }

  matches(selector) {
    const attr = ATTR.exec(selector)
    if (attr === null) throw new Error('fake DOM: unsupported selector ' + selector)
    if (!this.hasAttribute(attr[1])) return false
    return attr[2] === undefined || this.getAttribute(attr[1]) === attr[2]
  }

  querySelectorAll(selector) {
    const out = []
    const walk = (node) => {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child)
        walk(child)
      }
    }
    walk(this)
    return out
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null
  }
}

/** A fake ResizeObserver that records its callbacks so a test can fire it. */
function fakeResizeObservers() {
  const instances = []
  class FakeResizeObserver {
    constructor(callback) {
      this.callback = callback
      instances.push(this)
      this.targets = []
    }
    observe(target) { this.targets.push(target) }
    disconnect() { this.targets = []; instances.splice(instances.indexOf(this), 1) }
    /** Simulate a layout change. */
    fire() { this.callback([], this) }
  }
  return { ResizeObserver: FakeResizeObserver, instances }
}

const el = function (tag, attrs) { return new FakeElement(tag, attrs) }

/**
 * A document stand-in: an element with a `body`, a `defaultView` whose rAF is a
 * manual queue (so a test drives frames instead of waiting on a clock), and a
 * `getComputedStyle` that reports the theme tokens.
 */
function fakeDocument(options) {
  const opts = options || {}
  const doc = el('html')
  const body = el('body', opts.dark ? { 'data-ds-dark-theme': '' } : {})
  doc.appendChild(body)
  doc.body = body
  doc.visibilityState = 'visible'
  const queue = []
  const cancelled = new Set()
  let nextId = 1
  const view = {
    devicePixelRatio: opts.dpr === undefined ? 1 : opts.dpr,
    requestAnimationFrame(fn) {
      const id = nextId
      nextId += 1
      queue.push({ id, fn })
      return id
    },
    // The real API removes the pending callback, and so does this one: a module
    // that cancels its frame must leave the queue empty, or "no frame after stop"
    // would be testing the fake instead of the code.
    cancelAnimationFrame(id) {
      cancelled.add(id)
      for (let i = queue.length - 1; i >= 0; i -= 1) {
        if (queue[i].id === id) queue.splice(i, 1)
      }
    },
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)')
      return { matches: opts.reduceMotion === true }
    },
    performance: { now: function () { return opts.clock || 0 } },
    getComputedStyle() {
      return {
        fontFamily: 'monospace',
        getPropertyValue(name) {
          if (name === '--dsw-alias-brand-primary') return opts.accent || '#c6613f'
          if (name === '--dsw-alias-label-primary') return opts.text || '#1f1e1d'
          if (name === '--dsw-alias-bg-base') return opts.bg || '#f7f4ee'
          return ''
        },
      }
    },
  }
  doc.defaultView = view
  doc.queue = queue
  doc.createElement = function (tag) {
    const node = el(tag)
    // The layer's CSS box comes from its containing block (the conversation body),
    // which is what the real stylesheet's `position: absolute; inset: 0;
    // width: 100%; height: 100%` produces. `cssBox` says "CSS pins my box", so the
    // fake stops reporting the bitmap attributes as its layout size.
    node.rect = { left: 0, top: 0, width: opts.width || 1000, height: opts.height || 742 }
    node.cssBox = true
    return node
  }
  /** Run every queued frame callback once, skipping cancelled ones. */
  doc.stepFrame = function (timestamp) {
    const pending = queue.splice(0, queue.length)
    let ran = 0
    for (const entry of pending) {
      if (cancelled.has(entry.id)) continue
      entry.fn(timestamp)
      ran += 1
    }
    return ran
  }
  return doc
}

/** The host's conversation body inside a scroll container, on the given phase. */
function buildHost(doc, phase) {
  const content = el('div', {
    [CONTENT_ANCHOR.slice(1, -1)]: '',
    [PHASE_ATTR]: phase === undefined ? HERO_PHASE : phase,
  })
  // The body's own box: this is what the layer's containing block resolves to,
  // and what the module measures (it never measures the canvas — see `measure()`).
  content.rect = { left: 280, top: 80, width: 1000, height: 742 }
  const scroll = el('div', { [SCROLL_ANCHOR.slice(1, -1)]: '' })
  const seat = el('div', { 'data-composer-seat': '' })
  scroll.appendChild(seat)
  content.appendChild(scroll)
  doc.body.appendChild(content)
  return { content, scroll, seat }
}

/** A fake MutationObserver that records its callback and options. */
function fakeObservers() {
  const instances = []
  class FakeObserver {
    constructor(callback) {
      this.callback = callback
      instances.push(this)
    }
    observe(target, options) {
      this.target = target
      this.options = options
    }
    disconnect() {
      this.disconnected = true
      instances.splice(instances.indexOf(this), 1)
    }
  }
  return { Observer: FakeObserver, instances }
}

/** Build a started module on a hero-phase host, with a 1000×742 body. */
function startedModule(overrides) {
  const opts = overrides || {}
  const doc = fakeDocument(opts)
  const host = buildHost(doc, opts.phase)
  const observers = fakeObservers()
  const resizers = fakeResizeObservers()
  const ocean = createHeroOcean({
    doc,
    Observer: observers.Observer,
    ResizeObserver: opts.noResizeObserver ? null : resizers.ResizeObserver,
    now: function () { return opts.clock || 0 },
    // Passed through only when the test names it: `undefined` must mean "the
    // module's own default", which is what the blue-default test relies on.
    whaleInk: opts.whaleInk,
  })
  ocean.start()
  const canvas = ocean.canvas
  return { doc, host, ocean, canvas, observers, resizers }
}

const STEP = 1 / 60
/**
 * Slack for comparing a measured clearance against its requirement, in px.
 *
 * The spine lives in `Float32Array`s, so a coordinate near 1000 has a quantum of
 * about 6e-5px; a 19x19 segment-pair minimum accumulates that across both bodies
 * into a deficit of about 1e-5px. Measured worst case on the shipped motion:
 * 20.95099 against a need of 20.95100. This is quantisation, not overlap — the
 * world resolves to `CLEARANCE_FLOOR` of the lengths added and is allowed to rest
 * ON that floor, so a strict `>=` on the same number fails by the float's width.
 * Anything that genuinely closes in produces a deficit orders of magnitude larger
 * and still fails.
 */
const FLOAT_SLACK = 1e-4
function run(world, seconds) {
  const steps = Math.round(seconds / STEP)
  for (let i = 0; i < steps; i += 1) world.step(STEP)
  return world
}

/** A world with one shark, no fish, and its head placed by hand. */
function sharkAt(x, y, heading) {
  const world = new World([{ kind: 'classic', size: 1 }], 0)
  world.resize(1200, 800, 12, 18)
  const shark = world.sharks[0]
  const seg = shark.length / 19
  shark.heading = heading
  shark.speed = 30
  for (let i = 0; i < 20; i += 1) {
    shark.nodes[i * 2] = x - Math.cos(heading) * seg * i
    shark.nodes[i * 2 + 1] = y - Math.sin(heading) * seg * i
  }
  return { world, shark }
}

// --------------------------------------------------------------- the colours

test('theme colours are parsed from the two forms computed style returns', function () {
  assert.deepEqual(parseInk('#c6613f'), { r: 198, g: 97, b: 63 })
  assert.deepEqual(parseInk('#fff'), { r: 255, g: 255, b: 255 })
  assert.deepEqual(parseInk('rgb(31, 30, 29)'), { r: 31, g: 30, b: 29 })
  assert.deepEqual(parseInk('rgba(1, 2, 3, 0.5)'), { r: 1, g: 2, b: 3 })
  assert.deepEqual(parseInk('not-a-colour', { r: 9, g: 8, b: 7 }), { r: 9, g: 8, b: 7 })
  assert.deepEqual(parseInk(null), { r: 34, g: 34, b: 34 })
})

test('the palette comes from the live theme tokens', function () {
  const doc = fakeDocument({ accent: '#ab12cd', text: '#112233', bg: '#445566' })
  const palette = readPalette(doc, doc.body)
  assert.equal(palette.accent, '#ab12cd')
  assert.equal(palette.text, '#112233')
  assert.equal(palette.bg, '#445566')
  assert.equal(palette.dark, false)
  assert.equal(readPalette(null).accent, FALLBACK_PALETTE.accent)
  assert.equal(readPalette(undefined).accent, FALLBACK_PALETTE.accent)
})

test('dark mode is detected from the host body attribute', function () {
  const doc = fakeDocument({ dark: true })
  const palette = readPalette(doc, doc.body)
  assert.equal(palette.dark, true)
  assert.ok(palette.text.length > 0)
})

// ------------------------------------------------------------- the lure

function seededTest(name, fn) {
  test(name, function () {
    const random = Math.random;
    let state = 12415;
    Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    try { fn() } finally { Math.random = random }
  })
}

test('a click records the point and a splash, and nothing else', function () {
  const { world } = sharkAt(300, 400, 0)
  const click = world.lure(500, 300)
  assert.equal(click.x, 500)
  assert.equal(click.y, 300)
  // NO BEARING. A click used to carry a frozen `dx`/`dy` that steered every
  // whale for 2.5 s. That field is gone; the record is a position and a time.
  assert.equal(click.dx, undefined, 'a click must not carry a steering bearing')
  assert.equal(click.dy, undefined)
  assert.ok(world.events.some(function (e) {
    return e.kind === 'splash' && e.x === 500 && e.y === 300
  }), 'the blue pulse is what a click produces')
})

seededTest('a click does not change any whale heading, speed or position', function () {
  // THE REGRESSION THAT MATTERS: the user asked for the pointer-following
  // behaviour to be removed. Two identical worlds, one of which is clicked every
  // frame, must stay bit-for-bit identical — if a click still touches steering,
  // speed or the body, they diverge within a few frames.
  const a = new World(SHARK_SPECS, 0)
  a.resize(1000, 742, 12, 18)
  const b = Object.assign(new World([], 0), structuredClone(a))
  Math.random = function () { return 0.5 }
  for (let frame = 0; frame < 180; frame += 1) {
    b.lure(500 + (frame % 7) * 40, 300 + (frame % 5) * 30)
    a.step(STEP)
    b.step(STEP)
    a.sharks.forEach(function (sh, index) {
      assert.equal(b.sharks[index].heading, sh.heading,
        'a click must not tilt heading (frame ' + frame + ')')
      assert.equal(b.sharks[index].speed, sh.speed,
        'a click must not change speed (frame ' + frame + ')')
      assert.deepEqual(b.sharks[index].nodes, sh.nodes,
        'a click must not move a whale (frame ' + frame + ')')
    })
  }
})

seededTest('clicking the same corner repeatedly cannot drag the school there', function () {
  // The old lure pulled a common bearing toward the click, so a corner clicked
  // every second produced a visibly different tank from an unclicked one. With
  // clicks inert, the ONLY difference may be fish alarm — whale paths must stay
  // in the same family, not migrate to the corner.
  const plain = new World(SHARK_SPECS, 0)
  plain.resize(1000, 742, 12, 18)
  const clicked = Object.assign(new World([], 0), structuredClone(plain))
  Math.random = function () { return 0.5 }
  for (let frame = 0; frame < 600; frame += 1) {
    if (frame % 60 === 0) clicked.lure(0, 0)
    plain.step(STEP)
    clicked.step(STEP)
  }
  plain.sharks.forEach(function (sh, index) {
    const other = clicked.sharks[index]
    assert.deepEqual(other.nodes, sh.nodes,
      sh.kind + ' must swim the same route whether or not the corner was clicked')
    const cx = sh.nodes[0] + (sh.nodes[38] - sh.nodes[0]) / 2
    assert.ok(cx > 5, 'a clicked corner must not lure the school into it')
  })
})

test('the click record expires so a burst cannot accumulate state', function () {
  const { world } = sharkAt(300, 400, 0)
  world.lure(800, 400)
  assert.equal(world.lures.length, 1)
  run(world, 9)
  assert.equal(world.lures.length, 0, 'an old click record must be dropped')
})

test('clicks are capped so click-spam cannot accumulate state', function () {
  const { world } = sharkAt(300, 400, 0)
  for (let i = 0; i < 10; i += 1) world.lure(100 + i * 10, 100 + i * 10)
  assert.equal(world.lures.length, 4)
})

// ------------------------------------------------- the free-swimming whales
//
// WHAT IS GUARDED HERE, AND WHY IT IS NOT THE OLD LANE ASSERTIONS.
//
// The whales now swim upstream's controller: momentum plus a slow wander, an
// orbit patrol when calm, pursuit of prey in the forward cone when hungry,
// mutual avoidance and a headline keep-out, all folded into a speed-limited
// turn; the body is a follow-the-leader spine with a per-joint bend limit. An
// earlier build replaced that with a fixed homothetic-ellipse "lane" — rigid
// and provably contained, but it read as train cars on a track, which is what
// the user rejected. The lane suite asserted lane geometry that no longer
// exists. These tests guard the properties a real controller must keep instead:
// the animals keep moving, never blow up, the spine stays a rigid chain, the
// body follows the head, and a whale that leaves the frame comes back.

/** Largest residual of `|link - segment|` over the spine, in px. */
function worstLinkError(sh) {
  let worst = 0
  for (let k = 1; k < 20; k += 1) {
    const link = Math.hypot(sh.nodes[k * 2] - sh.nodes[(k - 1) * 2],
      sh.nodes[k * 2 + 1] - sh.nodes[(k - 1) * 2 + 1])
    const error = Math.abs(link - sh.segment)
    if (error > worst) worst = error
  }
  return worst
}

/** A fish-free tank, so a run measures whales alone. */
function tank(width, height, specs) {
  const world = new World(specs || SHARK_SPECS, 0)
  world.resize(width, height, 12, 18)
  return world
}

/** The upstream body length for a field (with the narrow-column width cap). */
function expectedBase(width, height) {
  const minSide = Math.min(width, height)
  let base = Math.min(430, Math.max(170, minSide * 0.44))
  const cap = Math.max(width * 0.42, 90)
  if (base > cap) base = cap
  return base
}

const VIEWPORTS = [[1000, 742], [703, 757], [520, 640], [320, 240], [1600, 400]]

seededTest('body length follows the upstream scale at every viewport', function () {
  for (const [width, height] of VIEWPORTS) {
    const world = tank(width, height)
    const base = expectedBase(width, height)
    // Sharks are sorted by length ascending; the roster sizes are 0.75/0.85/1.
    const sizes = SHARK_SPECS.map(function (s) { return s.size }).sort(function (a, b) { return a - b })
    world.sharks.forEach(function (sh, index) {
      assert.ok(Math.abs(sh.length - base * sizes[index]) < 1e-6,
        sh.kind + ' length ' + sh.length.toFixed(1) + ' is not ' + sizes[index]
        + ' x base ' + base.toFixed(1) + ' at ' + width + 'x' + height)
    })
    assert.ok(world.sharks[world.sharks.length - 1].length >= 90,
      'the largest whale must be readable, not a speck')
  }
})

seededTest('every whale keeps swimming and stays finite at every viewport', function () {
  for (const [width, height] of VIEWPORTS) {
    const world = tank(width, height)
    const travelled = world.sharks.map(function () { return 0 })
    const marks = world.sharks.map(function (sh) { return [sh.nodes[0], sh.nodes[1]] })
    for (let frame = 0; frame < 60 * 60; frame += 1) {
      world.step(STEP)
      world.sharks.forEach(function (sh, index) {
        for (let k = 0; k < 20; k += 1) {
          assert.ok(Number.isFinite(sh.nodes[k * 2]) && Number.isFinite(sh.nodes[k * 2 + 1]),
            sh.kind + ' node ' + k + ' went non-finite at ' + width + 'x' + height)
        }
        assert.ok(Number.isFinite(sh.heading) && Number.isFinite(sh.speed),
          sh.kind + ' heading/speed went non-finite')
        // The spine is a rigid chain: each node is placed exactly seg behind
        // the last, so the link error is float noise only.
        assert.ok(worstLinkError(sh) <= sh.segment * 0.01 + 0.05,
          sh.kind + ' broke its spine: link error ' + worstLinkError(sh).toFixed(3))
        travelled[index] += Math.hypot(sh.nodes[0] - marks[index][0], sh.nodes[1] - marks[index][1])
        marks[index] = [sh.nodes[0], sh.nodes[1]]
        if (frame % (10 * 60) === 599) travelled[index] -= 0
      })
    }
    travelled.forEach(function (_, index) {
      assert.ok(travelled[index] > 200,
        world.sharks[index].kind + ' covered only ' + travelled[index].toFixed(1)
        + 'px in 60s at ' + width + 'x' + height + ' — it stalled')
    })
  }
})

seededTest('the head turns freely and the body trails behind the head', function () {
  // FREE SWIMMING, not a fixed rail: over a minute every whale must change
  // heading by a visible amount, and every body node must sit behind the head.
  const world = tank(1000, 742)
  const start = world.sharks.map(function (sh) { return sh.heading })
  const turns = world.sharks.map(function () { return 0 })
  for (let frame = 0; frame < 60 * 60; frame += 1) {
    const before = world.sharks.map(function (sh) { return sh.heading })
    world.step(STEP)
    world.sharks.forEach(function (sh, index) {
      let d = sh.heading - before[index]
      d = Math.atan2(Math.sin(d), Math.cos(d))
      turns[index] += Math.abs(d)
    })
  }
  world.sharks.forEach(function (sh, index) {
    assert.ok(turns[index] > 3,
      sh.kind + ' barely turned (' + turns[index].toFixed(2) + ' rad in 60s) — that is a rail, not swimming')
    // The spine trails: the tail is farther from the head than the second node.
    const headToTail = Math.hypot(sh.nodes[38] - sh.nodes[0], sh.nodes[39] - sh.nodes[1])
    const headToNeck = Math.hypot(sh.nodes[2] - sh.nodes[0], sh.nodes[3] - sh.nodes[1])
    assert.ok(headToTail > headToNeck, sh.kind + ' body is not laid out behind the head')
  })
})

seededTest('a whale that leaves the frame turns back; none runs away', function () {
  // Upstream lets a body dip off-screen now and then, so strict in-bounds is not
  // the contract. The contract is bounded wandering: the head never strays more
  // than about one body length past an edge, and it spends most of its time
  // inside. This is what the "never wander away for good" turn-back buys.
  const world = tank(1000, 742)
  let outside = 0
  let samples = 0
  for (let frame = 0; frame < 120 * 60; frame += 1) {
    world.step(STEP)
    if (frame % 30 !== 0) continue
    samples += 1
    world.sharks.forEach(function (sh) {
      const hx = sh.nodes[0]
      const hy = sh.nodes[1]
      assert.ok(hx >= -sh.length && hx <= 1000 + sh.length,
        sh.kind + ' ran off on x at ' + hx.toFixed(1))
      assert.ok(hy >= -sh.length && hy <= 742 + sh.length,
        sh.kind + ' ran off on y at ' + hy.toFixed(1))
      if (hx < 0 || hx > 1000 || hy < 0 || hy > 742) outside += 1
    })
  }
  assert.ok(outside / (samples * world.sharks.length) < 0.5,
    'whales spent more than half the run off-screen')
})

seededTest('the real tank — three whales and 110 fish — stays alive for ten minutes', function () {
  // The shipped configuration for 600s: no non-finite node, no broken spine, and
  // steady progress every ten seconds. Fish are realistic prey here, so this also
  // exercises the pursuit path.
  const world = new World(SHARK_SPECS, 110)
  world.resize(1000, 742, 12, 18)
  const marks = world.sharks.map(function (sh) { return [sh.nodes[0], sh.nodes[1]] })
  for (let frame = 1; frame <= 600 * 60; frame += 1) {
    world.step(STEP)
    world.sharks.forEach(function (sh, index) {
      for (let k = 0; k < 20; k += 1) {
        assert.ok(Number.isFinite(sh.nodes[k * 2]) && Number.isFinite(sh.nodes[k * 2 + 1]),
          sh.kind + ' node ' + k + ' went non-finite after ' + (frame / 60).toFixed(0) + 's')
      }
      assert.ok(worstLinkError(sh) <= sh.segment * 0.01 + 0.05,
        sh.kind + ' broke its spine at ' + (frame / 60).toFixed(0) + 's')
      if (frame % (10 * 60) === 0) {
        const distance = Math.hypot(sh.nodes[0] - marks[index][0], sh.nodes[1] - marks[index][1])
        assert.ok(distance > 20,
          sh.kind + ' moved only ' + distance.toFixed(1) + 'px in 10s around '
          + (frame / 60).toFixed(0) + 's of a 600s run')
        marks[index] = [sh.nodes[0], sh.nodes[1]]
      }
    })
  }
})

seededTest('a click never steers or stops a whale, even under corner spam', function () {
  // Two identical tanks, one clicked into a corner every second: routes must stay
  // bit-identical (clicks do not steer) and the clicked tank must keep moving
  // (clicks do not stall the deck).
  const plain = tank(1000, 742)
  const clicked = Object.assign(new World([], 0), structuredClone(plain))
  // The controller is stochastic (wander draws Math.random every frame), so pin
  // the RNG: both tanks must see the same draws or they diverge by float noise
  // regardless of the click. A constant draw makes the comparison exact.
  Math.random = function () { return 0.5 }
  const travelled = clicked.sharks.map(function () { return 0 })
  const marks = clicked.sharks.map(function (sh) { return [sh.nodes[0], sh.nodes[1]] })
  for (let frame = 0; frame < 30 * 60; frame += 1) {
    if (frame % 60 === 0) clicked.lure(0, 0)
    plain.step(STEP)
    clicked.step(STEP)
    clicked.sharks.forEach(function (sh, index) {
      travelled[index] += Math.hypot(sh.nodes[0] - marks[index][0], sh.nodes[1] - marks[index][1])
      marks[index] = [sh.nodes[0], sh.nodes[1]]
    })
  }
  plain.sharks.forEach(function (sh, index) {
    const other = clicked.sharks[index]
    // Exact on the scalar state; the Float32 spine is compared within its own
    // quantum (a coordinate near 900 has a ULP of ~6e-5).
    assert.equal(other.heading, sh.heading,
      sh.kind + ' heading drifted when the corner was clicked')
    assert.equal(other.speed, sh.speed,
      sh.kind + ' speed drifted when the corner was clicked')
    for (let k = 0; k < 20; k += 1) {
      assert.ok(Math.abs(other.nodes[k * 2] - sh.nodes[k * 2]) < 1e-3
        && Math.abs(other.nodes[k * 2 + 1] - sh.nodes[k * 2 + 1]) < 1e-3,
        sh.kind + ' route diverged when the corner was clicked (node ' + k + ')')
    }
    assert.ok(travelled[index] > 200, sh.kind + ' stopped after corner spam')
  })
})

test('outside-field and non-primary clicks cannot create guidance', function () {
  const ui = startedModule()
  ui.host.content.dispatch('pointerdown', {clientX: 2, clientY: 2})
  ui.host.content.dispatch('pointerdown', {clientX: 400, clientY: 300, button: 2})
  assert.equal(ui.ocean.lures.length, 0)
  ui.ocean.stop()
})

test('the roster seeds distinct sharks', function () {
  assert.ok(SHARK_SPECS.length >= 2, 'more than one animal')
  const kinds = new Set(SHARK_SPECS.map(function (s) { return s.kind }))
  assert.equal(kinds.size, SHARK_SPECS.length, 'every shark is a different kind, not a clone')
  const world = new World(SHARK_SPECS, 0)
  world.resize(1200, 800, 12, 18)
  assert.equal(world.sharks.length, SHARK_SPECS.length)
})

// --------------------------------------------------------------- the mount

test('the layer mounts as the FIRST child of the conversation body', function () {
  const ui = startedModule({})
  assert.ok(ui.canvas, 'expected a mounted canvas')
  assert.equal(ui.host.content.children[0], ui.canvas, 'the canvas must be the first child')
  assert.ok(ui.canvas.hasAttribute(OCEAN_ATTR))
  assert.equal(ui.canvas.getAttribute('aria-hidden'), 'true',
    'the layer is decoration and must be hidden from assistive technology')
})

test('the layer does not mount when the host layout is not recognised', function () {
  const doc = fakeDocument({})
  const ocean = createHeroOcean({ doc, Observer: fakeObservers().Observer })
  ocean.start()
  assert.equal(ocean.mounted, false)
  assert.equal(doc.body.querySelector('[' + OCEAN_ATTR + ']'), null)
})

test('a body with no scroll container is left alone', function () {
  const doc = fakeDocument({})
  const content = el('div', { [CONTENT_ANCHOR.slice(1, -1)]: '', [PHASE_ATTR]: HERO_PHASE })
  content.appendChild(el('div'))
  doc.body.appendChild(content)
  assert.equal(findHeroHost(doc), null, 'the structural check requires the scroll container')
  const ocean = createHeroOcean({ doc, Observer: fakeObservers().Observer })
  ocean.start()
  assert.equal(ocean.mounted, false)
})

test('the canvas is sized in device pixels for the field in CSS pixels', function () {
  const ui = startedModule({ dpr: 2 })
  assert.equal(ui.canvas.width, 2000, '1000 CSS px at dpr 2')
  assert.equal(ui.canvas.height, 1484)
  assert.equal(ui.ocean.field.width, 1000)
  assert.equal(ui.ocean.field.height, 742)
})

test('device pixel ratio is capped so a 4x display does not quadruple the buffer', function () {
  const ui = startedModule({ dpr: 4 })
  assert.equal(ui.canvas.width, 1000 * TUNING.maxDpr)
})

test('the canvas is watched for size changes instead of measured every frame', function () {
  const ui = startedModule({})
  assert.equal(ui.resizers.instances.length, 1, 'expected a ResizeObserver on the canvas')
  assert.deepEqual(ui.resizers.instances[0].targets, [ui.canvas], 'watching the layer itself')

  ui.host.content.rect = { left: 280, top: 80, width: 1200, height: 800 }
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(40)
  assert.equal(ui.canvas.width, 1200, 'the new width is picked up')
  assert.equal(ui.canvas.height, 800)
})

test('a zero-sized layer paints nothing and never crashes', function () {
  const ui = startedModule({})
  ui.host.content.rect = { left: 0, top: 0, width: 0, height: 0 }
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(40)
  assert.equal(ui.ocean.painted, 0, 'nothing can be painted into a 0×0 layer')

  ui.host.content.rect = { left: 0, top: 0, width: 800, height: 600 }
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(400)
  assert.equal(ui.ocean.painted, 1, 'the layer paints again once it has a size')
})

test('a hero-phase frame paints the ocean', function () {
  const ui = startedModule({})
  ui.doc.stepFrame(40)
  assert.equal(ui.ocean.painted, 1)
  const texts = ui.canvas.contextCalls.filter(function (c) { return c[0] === 'fillText' })
  assert.ok(texts.length > 0, 'expected glyphs on the canvas')
})

test('the main canvas is never stroked — the grid lives on the offscreen surface', function () {
  const ui = startedModule({})
  ui.doc.stepFrame(40)
  const strokes = ui.canvas.contextCalls.filter(function (c) { return c[0] === 'stroke' })
  assert.equal(strokes.length, 0, 'the visible layer is filled, never stroked')
})

test('an active conversation paints nothing and drops no lure', function () {
  const ui = startedModule({ phase: 'active' })
  assert.equal(ui.doc.queue.length, 0, 'no loop may be scheduled outside the hero phase')
  assert.equal(ui.ocean.painted, 0)
  ui.host.content.dispatch('pointerdown', { clientX: 310, clientY: 220 })
  assert.equal(ui.ocean.lures.length, 0, 'a click outside the hero phase must be ignored')
})

test('a click on the conversation body drops a lure at the pointer', function () {
  const ui = startedModule({})
  ui.host.content.dispatch('pointerdown', { clientX: 310, clientY: 220 })
  const lures = ui.ocean.lures
  assert.equal(lures.length, 1)
  // The layer's box is its containing block (the conversation body), which the
  // fake places at (280, 80) — so a click at (310, 220) is (30, 140) inside it.
  assert.equal(lures[0].x, 30)
  assert.equal(lures[0].y, 140)
})

test('a resize that does not change the field moves nothing', function () {
  // THE LAYOUT REMAP IS FOR REAL RESIZES ONLY.
  //
  // Moving a whole animal is forbidden in normal swimming — that is the "整体平移"
  // the user reported — and the one legitimate place is a genuine field change,
  // where the school has to be kept visible. If that correction leaked into the
  // common path (a composer reflowing by a pixel, a repeated layout pass, a
  // pointer event) the school would jump for no reason. So: identical calls are
  // bit-identical, and a one-pixel change moves NOTHING.
  const world = new World(SHARK_SPECS, 0)
  world.resize(1000, 742, 12, 18)
  const snapshot = () => world.sharks.map(sh => Array.from(sh.nodes))
  const start = snapshot()

  for (let i = 0; i < 5; i += 1) world.resize(1000, 742, 12, 18)
  assert.deepEqual(snapshot(), start, 'a same-size resize must be idempotent')

  world.resize(1001, 742, 12, 18)
  world.resize(1001, 743, 12, 18)
  const moved = snapshot()
  let worst = 0
  for (let i = 0; i < start.length; i += 1) {
    for (let k = 0; k < 40; k += 1) worst = Math.max(worst, Math.abs(moved[i][k] - start[i][k]))
  }
  assert.equal(worst, 0, 'a one-pixel resize must not move a single node')
})

test('a pointer move steers the fish away, a pointer leave releases them', function () {
  const ui = startedModule({})
  ui.host.content.dispatch('pointermove', { clientX: 400, clientY: 300, pointerType: 'mouse' })
  assert.equal(ui.ocean.world.pointer.active, true)
  assert.equal(ui.ocean.world.pointer.x, 120)
  assert.equal(ui.ocean.world.pointer.y, 220)
  ui.host.content.dispatch('pointermove', { clientX: 900, clientY: 300, pointerType: 'touch' })
  assert.equal(ui.ocean.world.pointer.active, false, 'a touch must not leave a phantom cursor')
})

test('the field is sized from the containing block, never from the bitmap', function () {
  // THE RUNAWAY REGRESSION. A `<canvas>` is a replaced element: without a CSS box
  // it reports its BITMAP size from `getBoundingClientRect()`. The module used to
  // measure the canvas, multiply by devicePixelRatio and write the result back to
  // `canvas.width/height` — so every resize tick measured the previous bitmap and
  // made a bigger one. In the running app a 1000×742 area reached a 25973×13013
  // bitmap (≈1.3 GB) while looking "mounted and visible" but painting nothing
  // usable. The field must be the PARENT's box, and must stay there.
  const ui = startedModule({ dpr: 2 })
  assert.equal(ui.canvas.width, 1000 * 2, 'bitmap width follows the body, not itself')
  assert.equal(ui.canvas.height, 742 * 2)
  ui.canvas.cssBox = undefined
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(40)
  assert.equal(ui.canvas.width, 2000, 'the bitmap must not grow when it is re-measured')
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(80)
  assert.equal(ui.canvas.width, 2000, 'and must stay stable after repeated ticks')
  ui.resizers.instances[0].fire()
  ui.doc.stepFrame(120)
  assert.equal(ui.canvas.width, 2000, 'no exponential growth over many ticks')
})

test('a click is never intercepted: no preventDefault, no propagation stop', function () {
  const ui = startedModule({})
  let prevented = false
  let stopped = false
  ui.host.content.dispatch('pointerdown', {
    clientX: 100,
    clientY: 100,
    preventDefault() { prevented = true },
    stopPropagation() { stopped = true },
  })
  assert.equal(prevented, false, 'the backdrop must never cancel the host’s pointer event')
  assert.equal(stopped, false, 'the backdrop must never swallow the host’s pointer event')
})

test('the listener sits on the body, so a click on the composer card works too', function () {
  const ui = startedModule({})
  const card = el('div', { 'data-composer-card': '' })
  ui.host.seat.appendChild(card)
  card.dispatch('pointerdown', { clientX: 500, clientY: 500 })
  assert.equal(ui.ocean.lures.length, 0, 'the card itself is not a listener target')
  ui.host.content.dispatch('pointerdown', { clientX: 500, clientY: 500 })
  assert.equal(ui.ocean.lures.length, 1, 'the bubbled event does drop a lure')
})

test('flipping to the active phase stops the loop and clears the field', function () {
  const ui = startedModule({})
  ui.doc.stepFrame(40)
  assert.equal(ui.ocean.painted, 1)
  ui.host.content.setAttribute(PHASE_ATTR, 'active')
  ui.ocean.syncPhase()
  assert.equal(ui.ocean.painted, 0, 'the field must clear when the conversation starts')
  assert.equal(ui.doc.queue.length, 0, 'and the loop must stop')
})

test('flipping back to the hero phase resumes painting', function () {
  const ui = startedModule({})
  ui.host.content.setAttribute(PHASE_ATTR, 'active')
  ui.ocean.syncPhase()
  ui.host.content.setAttribute(PHASE_ATTR, HERO_PHASE)
  ui.ocean.syncPhase()
  ui.doc.stepFrame(500)
  assert.equal(ui.ocean.painted, 1)
})

test('the observer watches exactly the phase attribute and the child list', function () {
  const ui = startedModule({})
  const observer = ui.observers.instances[0]
  assert.deepEqual(observer.options, {
    childList: true, subtree: true, attributes: true, attributeFilter: [PHASE_ATTR],
  })
  assert.equal(observer.target, ui.doc.body)
})

test('a body rendered AFTER start still gets the layer', function () {
  // The mount gate regression: the plugin activates before React has rendered the
  // conversation body. A phase filter before the first successful sweep would
  // deadlock the feature for the whole session.
  const doc = fakeDocument({})
  const observers = fakeObservers()
  const resizers = fakeResizeObservers()
  const ocean = createHeroOcean({
    doc,
    Observer: observers.Observer,
    ResizeObserver: resizers.ResizeObserver,
    now: function () { return 0 },
  })
  ocean.start()
  assert.equal(ocean.mounted, false)
  const host = buildHost(doc, HERO_PHASE)
  observers.instances[0].callback([{ type: 'childList', addedNodes: [host.content], removedNodes: [] }])
  doc.stepFrame(40)
  assert.equal(ocean.mounted, true, 'the added body must mount the layer')
  assert.equal(host.content.children[0], ocean.canvas)
})

test('a recreated conversation body gets a fresh layer and fresh listeners', function () {
  const ui = startedModule({})
  const old = ui.host.content
  ui.doc.body.removeChild(old)
  const replacement = buildHost(ui.doc, HERO_PHASE)
  ui.ocean.sweep()
  assert.equal(ui.ocean.mounted, true)
  assert.equal(replacement.content.children[0], ui.ocean.canvas, 'the layer moved to the new body')
  assert.equal(old.querySelector('[' + OCEAN_ATTR + ']'), null, 'the old body keeps nothing')
  replacement.content.dispatch('pointerdown', { clientX: 320, clientY: 220 })
  assert.equal(ui.ocean.lures.length, 1, 'the new body receives clicks')
})

// -------------------------------------------------------- reduced motion

test('reduced motion paints once, statically, and never loops', function () {
  const ui = startedModule({ reduceMotion: true })
  assert.equal(ui.ocean.reducedMotion, true)
  assert.equal(ui.ocean.painted, 1, 'the ocean is still drawn once')
  const clears = ui.canvas.contextCalls.filter(function (c) { return c[0] === 'clearRect' }).length
  assert.equal(ui.doc.queue.length, 0, 'no frame may be scheduled')
  assert.equal(ui.ocean.pushLure(100, 100), false, 'no lure under reduced motion')
  assert.equal(ui.ocean.lures.length, 0)
  ui.doc.stepFrame(100)
  assert.equal(ui.canvas.contextCalls.filter(function (c) { return c[0] === 'clearRect' }).length, clears,
    'and nothing repaints')
})

test('a live preference change stops and restarts the loop, and stop unsubscribes', function () {
  // THE PREFERENCE IS NOT READ ONCE. A user who flips "reduce motion" in the OS
  // (or a screen reader that does) expects the backdrop to freeze there and then,
  // and to resume when they flip it back — without reloading the app. The
  // listener must also be removed on stop, or a torn-down module keeps a
  // reference and the media query keeps calling into it.
  //
  // The fake view returns a FRESH object per matchMedia() call, so this test
  // pins ONE stable query object: the module subscribes to the object it got,
  // and a test that fired a different object would prove nothing.
  const doc = fakeDocument({})
  const host = buildHost(doc, HERO_PHASE)
  const observers = fakeObservers()
  const resizers = fakeResizeObservers()
  const listeners = new Set()
  const query = {
    matches: false,
    addEventListener(type, fn) { if (type === 'change') listeners.add(fn) },
    removeEventListener(type, fn) { if (type === 'change') listeners.delete(fn) },
    dispatch(matches) {
      query.matches = matches
      for (const fn of Array.from(listeners)) fn({ matches })
    },
  }
  doc.defaultView.matchMedia = function (text) {
    assert.equal(text, '(prefers-reduced-motion: reduce)')
    return query
  }
  const ocean = createHeroOcean({
    doc,
    Observer: observers.Observer,
    ResizeObserver: resizers.ResizeObserver,
  })
  ocean.start()
  assert.equal(ocean.reducedMotion, false)
  assert.equal(listeners.size, 1, 'the module subscribes exactly once')
  assert.ok(doc.queue.length > 0, 'and the animated loop is running')

  // Reduce: the frame is cancelled and the scene is painted once, statically.
  query.dispatch(true)
  assert.equal(ocean.reducedMotion, true)
  assert.equal(doc.queue.length, 0, 'no frame may stay queued after the switch')
  assert.equal(ocean.painted, 1, 'the frozen scene is still painted')
  assert.equal(ocean.pushLure(120, 90), false, 'and clicks stay inert under reduced motion')

  // Restore: the loop comes back on its own.
  query.dispatch(false)
  assert.equal(ocean.reducedMotion, false)
  assert.ok(doc.queue.length > 0, 'the loop must restart when motion is allowed again')

  ocean.stop()
  assert.equal(listeners.size, 0, 'stop must drop the media-query listener')
  query.dispatch(true)
  assert.equal(ocean.reducedMotion, false, 'a stopped module must not react to the preference')
  assert.equal(doc.queue.length, 0)
})

// --------------------------------------------------------------- teardown

test('stop removes the layer, both listeners and the observer', function () {
  const ui = startedModule({})
  const observer = ui.observers.instances[0]
  ui.ocean.stop()
  assert.equal(ui.ocean.started, false)
  assert.equal(ui.ocean.mounted, false)
  assert.equal(ui.doc.body.querySelector('[' + OCEAN_ATTR + ']'), null, 'the canvas is gone')
  assert.equal(observer.disconnected, true, 'the observer is disconnected')
  assert.equal(ui.host.content.listeners.length, 0, 'the pointer listeners are removed')
  ui.ocean.stop()
})

test('start is idempotent and never double-mounts', function () {
  const ui = startedModule({})
  const first = ui.ocean.canvas
  ui.ocean.start()
  assert.equal(ui.ocean.canvas, first)
  assert.equal(ui.host.content.querySelectorAll('[' + OCEAN_ATTR + ']').length, 1)
})

// ---------------------------------------------------------- the switch

test('the setting defaults on, sanitises a legacy payload, and only a false turns it off', function () {
  assert.equal(DEFAULT_STATE.heroRipple, true)
  assert.equal(sanitize({}).heroRipple, true)
  assert.equal(sanitize({ heroRipple: false }).heroRipple, false)
  assert.equal(sanitize({ heroRipple: 'no' }).heroRipple, true,
    'only an explicit boolean false may disable it')
  assert.equal(sanitize({ heroRipple: true }).heroRipple, true)
  assert.equal(sanitize({ warmth: 60, accent: 'ochre' }).heroRipple, true,
    'a legacy payload without the key keeps the shipped look')
})

test('the switch has its own settings row with bilingual copy', function () {
  const panel = createPanel({
    React: {
      createElement() { return null },
      useSyncExternalStore(store, get) { return get() },
    },
    primitives: null,
    settings: { getState: function () { return sanitize({}) }, subscribe: function () { return function () {} } },
    themeMode: null,
  })
  const row = panel.slots.find(function (slot) { return slot.key === 'heroRipple' })
  assert.ok(row, 'the switch must have a settings row')
  assert.equal(row.id, 'dsh-cds-theme-hero-ripple')
  assert.equal(row.order, 44, 'order 44 is the next free seat after 43')
  assert.ok(panel.appearanceSlots.indexOf(row) >= 0, 'it belongs on the theme page')
  for (const key of [row.titleKey, row.descKey]) {
    assert.ok(Object.hasOwn(en, key), 'en is missing ' + key)
    assert.ok(Object.hasOwn(zh, key), 'zh is missing ' + key)
  }
})

test('the switch is the ONLY thing that gates the stylesheet block', function () {
  const on = buildCssFor(sanitize({ heroRipple: true }))
  const off = buildCssFor(sanitize({ heroRipple: false }))
  const marker = '/* ---- blank-session backdrop'
  assert.ok(on.includes(marker), 'the layer rules must be emitted when the switch is on')
  assert.ok(!off.includes(marker), 'the layer rules must be gone when the switch is off')
  const blockStart = on.indexOf(marker)
  const blockEnd = on.indexOf('/* ----', blockStart + marker.length)
  const rest = on.slice(0, blockStart) + on.slice(blockEnd)
  assert.equal(rest, off, 'only the backdrop block may change with the switch')
})

test('the layer rules are hero-scoped, stable-hook-only, and promote the layer', function () {
  const css = buildCssFor(sanitize({}))
  const block = css.slice(css.indexOf('/* ---- blank-session backdrop'))
  const text = block.slice(0, block.indexOf('/* ----', 1) < 0 ? undefined : block.indexOf('/* ----', 1))
  assert.ok(text.includes('[data-conversation-content][data-content-phase="hero"]'),
    'the promotion must be scoped to the blank-session phase')
  assert.ok(text.includes('isolation: isolate'))
  assert.ok(text.includes('z-index: -1'), 'the layer must paint behind the hero stack')
  assert.ok(text.includes('pointer-events: none'), 'the layer must never eat a click')
  assert.ok(text.includes('[' + OCEAN_ATTR + ']'), 'the rules must key on this plugin’s own marker')
  assert.ok(text.includes('[data-composer-card]'), 'the card must let the ocean through')
  assert.ok(/color-mix\(in srgb, var\(--dsw-specific-input-major\) 82%, transparent\)/.test(text),
    'the see-through card must mix the theme’s own input surface')
  assert.ok(!/\.\w+_\w+_\d+/.test(text), 'no salted class may appear in the block')
  for (const line of text.split('\n')) {
    if (!line.includes('{') || line.trim().startsWith('/*')) continue
    if (!line.includes('data-')) continue
    assert.ok(!/data-content-phase="active"/.test(line), 'no rule may target the active phase')
  }
})

// --------------------------------------------------------- the whale colour
//
// The row offers EXACTLY THREE values: black (the shipped default), blue (the
// DeepSeek brand blue) and live (the hue walk). The values and the copy are the
// user's requirement, so the tests pin them literally rather than by shape.

test('the whale ink ships black, and the row offers exactly black, blue and live', function () {
  // THE DEFAULT IS THE FEATURE. A payload from before this row existed has no
  // `whaleInk` field at all, and an install that never touches the row must get
  // BLACK — the page's own ink, the least conspicuous of the three.
  assert.equal(DEFAULT_STATE.whaleInk, 'black')
  assert.equal(sanitize({}).whaleInk, 'black', 'a legacy payload gets black')
  assert.equal(sanitize({ whaleInk: 'black' }).whaleInk, 'black')
  assert.equal(sanitize({ whaleInk: 'blue' }).whaleInk, 'blue')
  assert.equal(sanitize({ whaleInk: 'live' }).whaleInk, 'live')
  // The removed `deepseek` entry maps onto `blue`, which carries the colour it
  // used to have — an existing preference keeps its exact pigment.
  assert.equal(sanitize({ whaleInk: 'deepseek' }).whaleInk, 'blue',
    'the retired deepseek value becomes blue')
  // An unknown value is coerced, never carried through to the painter.
  assert.equal(sanitize({ whaleInk: 'chartreuse' }).whaleInk, 'black')
  assert.equal(sanitize({ whaleInk: 42 }).whaleInk, 'black')
  assert.equal(sanitize({ whaleInk: null }).whaleInk, 'black')
  assert.deepEqual(WHALE_INKS, ['black', 'blue', 'live'])
})

test('blue is the DeepSeek brand blue, and black is the page ink', function () {
  // THE EXACT BRAND PIGMENT, in both modes: #4176e6 / #7aaaff.
  assert.deepEqual(whaleInkColor('blue', { dark: false }), { r: 65, g: 118, b: 230 })
  assert.deepEqual(whaleInkColor('blue', { dark: true }), { r: 122, g: 170, b: 255 })
  // A saved `deepseek` value reaches the same colour through the alias.
  assert.deepEqual(whaleInkColor(sanitize({ whaleInk: 'deepseek' }).whaleInk, { dark: false }),
    { r: 65, g: 118, b: 230 })
  // Black is the page's own ink: pure black on a light page, and the host's light
  // ink on a dark one (pure black would be invisible there).
  assert.deepEqual(whaleInkColor('black', { dark: false }), { r: 0, g: 0, b: 0 })
  const darkBlack = whaleInkColor('black', { dark: true })
  assert.ok(darkBlack.r > 200 && darkBlack.g > 200 && darkBlack.b > 200,
    'black inverts to the light ink on a dark page, got ' + JSON.stringify(darkBlack))
  // The three are distinct pigments, or the row would offer nothing.
  assert.notDeepEqual(whaleInkColor('black', {}), whaleInkColor('blue', {}))
})

test('dark mode lifts the brand blue instead of reusing the light colour', function () {
  // The glyph alphas are fixed, so the INK has to carry the mode: a dark blue at
  // 0.5 alpha on #1a1a18 is invisible.
  for (const inkId of ['black', 'blue']) {
    const light = whaleInkColor(inkId, { dark: false })
    const dark = whaleInkColor(inkId, { dark: true })
    assert.notDeepEqual(light, dark, inkId + ' must differ per mode')
    const lumaLight = light.r * 0.299 + light.g * 0.587 + light.b * 0.114
    const lumaDark = dark.r * 0.299 + dark.g * 0.587 + dark.b * 0.114
    assert.ok(lumaDark > lumaLight, inkId + ' is lighter on the dark surface')
  }
  assert.ok(whaleInkColor('blue', { dark: true }).b > whaleInkColor('blue', { dark: true }).r,
    'blue stays blue in dark mode')
})

test('live mode walks the hue and is a pure function of the clock', function () {
  const t0 = whaleInkColor('live', { time: 0 })
  const quarter = whaleInkColor('live', { time: HUE_PERIOD_S / 4 })
  const half = whaleInkColor('live', { time: HUE_PERIOD_S / 2 })
  const full = whaleInkColor('live', { time: HUE_PERIOD_S })
  // A full period returns to the start: the walk is periodic, so it never jumps.
  assert.deepEqual(full, t0, 'one period is one full turn')
  // A quarter turn is a different colour, and NOT just a darker one — the hue
  // moved rather than the brightness.
  assert.notDeepEqual(quarter, t0)
  assert.notDeepEqual(half, t0)
  // Deterministic: same time, same colour (no hidden random, no wall clock).
  assert.deepEqual(whaleInkColor('live', { time: 12.5 }), whaleInkColor('live', { time: 12.5 }))
  // A missing timestamp must still paint: the first frame of a rAF can arrive
  // with no argument.
  const noTime = whaleInkColor('live', {})
  assert.ok(Number.isFinite(noTime.r) && Number.isFinite(noTime.g) && Number.isFinite(noTime.b))
  assert.ok(!Number.isNaN(whaleInkColor('live', { time: NaN }).r))
  // The walk stays at a legible saturation in both modes — no washed-out pastels
  // on the light page and no near-black on the dark one.
  for (const time of [0, 5, 11, 19, 27, 35]) {
    const light = whaleInkColor('live', { time: time, dark: false })
    const dark = whaleInkColor('live', { time: time, dark: true })
    const luma = function (c) { return (c.r * 0.299 + c.g * 0.587 + c.b * 0.114) / 255 }
    assert.ok(luma(light) < 0.75, 'a live colour on the light page stays dark enough')
    assert.ok(luma(dark) > 0.45, 'a live colour on the dark page stays light enough')
  }
})

test('an unknown ink mode falls through to the animated walk, never to a hole', function () {
  // `whaleInkColor` is the last line of defence: `sanitize()` already coerces, but
  // a direct call must not return `undefined` and paint nothing.
  const color = whaleInkColor('not-a-mode', { time: 3 })
  assert.equal(typeof color.r, 'number')
  assert.equal(typeof color.g, 'number')
  assert.equal(typeof color.b, 'number')
})

test('whaleCss formats a canvas fill and clamps alpha', function () {
  assert.equal(whaleCss({ r: 32, g: 74, b: 168 }, 0.5), 'rgba(32,74,168,0.500)')
  assert.equal(whaleCss({ r: 32, g: 74, b: 168 }, 2), 'rgba(32,74,168,1.000)')
  assert.equal(whaleCss({ r: 32, g: 74, b: 168 }, -1), 'rgba(32,74,168,0.000)')
  // A rounding host float still produces integers a canvas parses.
  assert.equal(whaleCss({ r: 32.4, g: 74.6, b: 168.2 }, 0.25), 'rgba(32,75,168,0.250)')
})

test('the layer paints the whales in the chosen colour, not the page ink', function () {
  const ui = startedModule({})
  ui.doc.stepFrame(40)
  const painted = ui.ocean.whaleColor
  assert.ok(painted, 'a frame must have resolved a whale colour')
  const expected = whaleInkColor('black', { dark: ui.ocean.palette.dark, time: ui.ocean.world.time })
  assert.deepEqual(painted, expected, 'the default is the black the policy names')

  // Switching to the brand blue repaints in that colour, with no remount.
  const canvasBefore = ui.ocean.canvas
  assert.equal(ui.ocean.setWhaleInk('blue'), 'blue')
  ui.doc.stepFrame(400)
  assert.equal(ui.ocean.canvas, canvasBefore, 'the layer is not rebuilt for a colour change')
  assert.deepEqual(ui.ocean.whaleColor, whaleInkColor('blue', { dark: ui.ocean.palette.dark, time: ui.ocean.world.time }))

  // And the canvas shows it: the painter is upstream's again — opaque blocks
  // shaded by level and tinted per species, glyphs in near-black/accent — so
  // the whale-colour row no longer paints glyphs in one rgba pigment. It
  // blends the species tint toward its hue instead. The fake context records
  // each `fillText` with the `fillStyle` in force, so this stays an assertion
  // about what was DRAWN: after the blue switch, edge glyphs (upstream grey ×
  // blended tint, plain opaque rgb()) must lean blue far past the species
  // tint's own slight cool bias (classic tb/tr ≈ 1.14; blue-blended ≈ 2.3).
  const glyphFills = ui.canvas.contextCalls
    .filter(function (call) { return call[0] === 'fillText' })
    .map(function (call) { return call[5] || '' })
  assert.ok(glyphFills.length > 0, 'the frame must have drawn glyphs')
  const edgeFill = function (style) {
    const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(style)
    return m === null ? null : { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) }
  }
  assert.ok(glyphFills.some(function (style) {
    const rgb = edgeFill(style)
    return rgb !== null && rgb.b > rgb.r * 1.8 && rgb.b > 60
  }), 'after the blue switch at least one tinted glyph fill must lean blue, saw '
    + JSON.stringify(glyphFills.filter(function (s) { return edgeFill(s) !== null }).slice(0, 3)))
})

test('an unknown mode is coerced on the way in, so a stale key cannot blank the whales', function () {
  const ui = startedModule({ whaleInk: 'chartreuse' })
  assert.equal(ui.ocean.whaleInk, 'black')
  ui.doc.stepFrame(40)
  assert.deepEqual(ui.ocean.whaleColor, whaleInkColor('black', { dark: ui.ocean.palette.dark, time: ui.ocean.world.time }))
})

test('reduced motion repaints once when the colour changes', function () {
  // Under reduced motion there is no loop, so a colour set after the single paint
  // would otherwise never reach the canvas — a setting that silently does nothing
  // on exactly the machines that cannot afford the loop.
  const ui = startedModule({ reduceMotion: true })
  const before = ui.ocean.whaleColor
  assert.deepEqual(before, whaleInkColor('black', { dark: ui.ocean.palette.dark, time: ui.ocean.world.time }))
  ui.ocean.setWhaleInk('blue')
  assert.deepEqual(ui.ocean.whaleColor, whaleInkColor('blue', { dark: ui.ocean.palette.dark, time: ui.ocean.world.time }),
    'the settled frame is repainted in the new colour')
  assert.equal(ui.doc.queue.length, 0, 'still no loop')
})

test('the whale colour is a settings row with three options and bilingual copy', function () {
  const panel = createPanel({
    React: {
      createElement() { return null },
      useSyncExternalStore(store, get) { return get() },
    },
    primitives: null,
    settings: { getState: function () { return sanitize({}) }, subscribe: function () { return function () {} } },
    themeMode: null,
  })
  const row = panel.slots.find(function (slot) { return slot.key === 'whaleInk' })
  assert.ok(row, 'the colour must have its own settings row')
  assert.equal(row.id, 'dsh-cds-theme-whale-ink')
  // 49: the first order that no retired row ever held (45/46/47 are vacated and
  // 40/41 belong to usage-stats), so taking one of those would break the vacancy
  // contract the settings page is reviewed against.
  assert.equal(row.order, 49)
  assert.ok(panel.appearanceSlots.indexOf(row) >= 0, 'it belongs on the theme page')
  for (const key of [row.titleKey, row.descKey]) {
    assert.ok(Object.hasOwn(en, key), 'en is missing ' + key)
    assert.ok(Object.hasOwn(zh, key), 'zh is missing ' + key)
  }
  for (const inkId of WHALE_INKS) {
    assert.ok(Object.hasOwn(en, 'whaleInk.' + inkId), 'en is missing the ' + inkId + ' label')
    assert.ok(Object.hasOwn(zh, 'whaleInk.' + inkId), 'zh is missing the ' + inkId + ' label')
  }
})

test('the row renders one button per option, marking the stored one', function () {
  // A minimal React stand-in: the row only calls `createElement` and
  // `useSyncExternalStore`, so the element tree is assertable without a renderer.
  const elements = []
  const React = {
    createElement: function (type, props) {
      const node = { type: type, props: props || {}, children: Array.prototype.slice.call(arguments, 2) }
      elements.push(node)
      return node
    },
    useSyncExternalStore(store, get) { return get() },
  }
  const state = sanitize({ whaleInk: 'blue' })
  let written = null
  const panel = createPanel({
    React: React,
    primitives: null,
    settings: {
      getState: function () { return state },
      subscribe: function () { return function () {} },
      setState: function (patch) { written = patch },
    },
    themeMode: null,
  })
  const row = panel.appearanceSlots.find(function (slot) { return slot.key === 'whaleInk' })
  // The registered component is a BOUND wrapper: it returns an element whose type
  // is the row component. Invoking that element's type is what a renderer does
  // next, so the fake has to do it too or the buttons are never created.
  const wrapper = row.component({ t: function (key) { return key } })
  wrapper.type(wrapper.props)
  const buttons = elements.filter(function (node) { return node.type === 'button' })
  assert.equal(buttons.length, 3, 'three options, no fourth state')
  const selected = buttons.filter(function (node) { return node.props['data-selected'] === 'true' })
  assert.equal(selected.length, 1, 'exactly one option is selected')
  assert.equal(selected[0].props['data-ink'], 'blue', 'the stored value is the selected one')
  for (const button of buttons) {
    assert.equal(button.props['aria-pressed'], button.props['data-selected'] === 'true',
      'aria-pressed is the truth, data-selected only drives paint')
  }
  // Clicking writes the key the store and the layer both read.
  buttons[2].props.onClick()
  assert.deepEqual(written, { whaleInk: 'live' })
})

// ------------------------------------------------------------ the artifact

test('the committed client bundle carries the ocean module', function () {
  // `client/client.js` is the shipped artifact; a link: install never builds.
  const artifact = readFileSync(new URL('../client/client.js', import.meta.url), 'utf8')
  assert.ok(artifact.includes(OCEAN_ATTR), 'the built bundle must carry the layer attribute')
  assert.ok(artifact.includes('createHeroOcean'), 'the built bundle must carry the module')
  assert.ok(artifact.includes('hammerhead'), 'the built bundle must carry the vendored roster')
})