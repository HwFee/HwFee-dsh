/**
 * Official conversation.hero.headline HOC contribution with a feature-detected
 * fallback to the structural DOM marker on hosts that do not declare it.
 *
 *   node test/hero-slot.test.mjs
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  GREETING_SLOT_ATTR, GREETING_SLOT_KEY, createGreetingLayer, installGreetingSlot,
} from '../client/src/hero-slot.js'
import { GREETING_ATTR } from '../client/src/hero.js'
import { buildCssFor } from '../client/src/styles.js'
import { sanitize } from '../client/src/constants.js'

function fakeReact() {
  return {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children }
    },
    isValidElement(value) {
      return value !== null && typeof value === 'object' && typeof value.type === 'string'
    },
    cloneElement(element, extraProps) {
      return { ...element, props: { ...element.props, ...extraProps } }
    },
  }
}

test('the official layer attributes the host headline span in place, with no wrapper', function () {
  const React = fakeReact()
  const child = React.createElement('span', { className: 'host-title' }, 'Welcome back')
  const layer = createGreetingLayer({ React })
  const tree = layer({ children: child })
  assert.equal(tree.type, 'span')
  assert.equal(tree.props.className, 'host-title')
  assert.equal(tree.props[GREETING_SLOT_ATTR], '')
  assert.notEqual(tree, child, 'cloneElement returns a new element rather than mutating the host one')
  assert.deepEqual(tree.children, ['Welcome back'])
})

test('non-element children get a plain inline span carrying the slot attribute', function () {
  const layer = createGreetingLayer({ React: fakeReact() })
  const tree = layer({ children: ['one', 'two'] })
  assert.equal(tree.type, 'span')
  assert.equal(tree.props[GREETING_SLOT_ATTR], '')
})

test('the official slot is registered synchronously and never starts the DOM fallback', async function () {
  const registrations = []
  let injectedKey = null
  let markerStarts = 0
  const slots = {
    inject(key, callback) {
      injectedKey = key
      return callback()
    },
    register(options, component) {
      registrations.push({ options, component })
      return function dispose() {}
    },
  }
  const controller = installGreetingSlot({
    slots,
    React: fakeReact(),
    document: {},
    createMarker() {
      markerStarts += 1
      return { start() {}, stop() {} }
    },
    fallbackDelayMs: 0,
  })
  assert.equal(injectedKey, GREETING_SLOT_KEY)
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].options.name, GREETING_SLOT_KEY)
  assert.equal(registrations[0].options.id, 'cds-greeting')
  assert.equal(registrations[0].options.order, -1, 'the layer must be outermost so it wraps account-greeting too')
  assert.equal(controller.slotBacked(), true)
  await new Promise(function wait(resolve) { setTimeout(resolve, 5) })
  assert.equal(markerStarts, 0, 'an official host never gets the fallback mark')
  controller.dispose()
})

test('an older host without the slot falls back to the structural marker and restores it', async function () {
  let starts = 0
  let stops = 0
  const controller = installGreetingSlot({
    slots: {
      inject() { return function dispose() {} },
      register() { throw new Error('must not register when the slot is absent') },
    },
    React: fakeReact(),
    document: {},
    createMarker() {
      return { start() { starts += 1 }, stop() { stops += 1 } }
    },
    fallbackDelayMs: 0,
  })
  assert.equal(controller.slotBacked(), false)
  await new Promise(function wait(resolve) { setTimeout(resolve, 5) })
  assert.equal(starts, 1)
  controller.dispose()
  assert.equal(stops, 1)
})

test('a late declaration of the slot stops the fallback and keeps only the official layer', async function () {
  let lateCallback = null
  let fallbackStarts = 0
  let fallbackStops = 0
  let registrations = 0
  const controller = installGreetingSlot({
    slots: {
      inject(key, callback) {
        lateCallback = callback
        return function dispose() {}
      },
      register() {
        registrations += 1
        return function dispose() {}
      },
    },
    React: fakeReact(),
    document: {},
    createMarker() {
      return { start() { fallbackStarts += 1 }, stop() { fallbackStops += 1 } }
    },
    fallbackDelayMs: 0,
  })
  await new Promise(function wait(resolve) { setTimeout(resolve, 5) })
  assert.equal(fallbackStarts, 1)
  assert.equal(typeof lateCallback, 'function')
  lateCallback()
  assert.equal(controller.slotBacked(), true)
  assert.equal(registrations, 1)
  assert.equal(fallbackStops, 1)
  controller.dispose()
})

test('a failed official registration degrades to the fallback instead of going unthemed', function () {
  let fallbackStarts = 0
  const controller = installGreetingSlot({
    slots: {
      inject(key, callback) { return callback() },
      register() { throw new Error('slot registration refused') },
    },
    React: fakeReact(),
    document: {},
    createMarker() {
      return { start() { fallbackStarts += 1 }, stop() {} }
    },
    warn() {},
  })
  assert.equal(controller.slotBacked(), false)
  assert.equal(fallbackStarts, 1)
  controller.dispose()
})

test('the stylesheet paints both the official and fallback marks with the same serif display', function () {
  const css = buildCssFor(sanitize({}))
  const official = css.split('[data-cds-greeting-slot] {')[1]
  assert.ok(official, 'expected a [data-cds-greeting-slot] rule')
  const fallback = css.split('[data-cds-greeting] {')[1]
  assert.ok(fallback, 'expected the fallback rule to remain')
  assert.equal(official.split('}')[0], fallback.split('}')[0])
  assert.match(official, /font-family: var\(--font-anthropic-serif\) !important/)
  assert.notEqual(GREETING_SLOT_ATTR, GREETING_ATTR)
})
