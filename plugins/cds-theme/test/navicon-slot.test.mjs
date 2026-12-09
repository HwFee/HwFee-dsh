/**
 * The official `settings.section.icon` contribution for the theme page.
 *
 * The DOM fallback (`navicon.js`) has its own suite; this one pins the new
 * path: a React component that draws the same nested-rounded-square glyph with
 * the host-requested size and an active marker, so the settings shell's
 * `renderSlot('settings.section.icon', { size, active }, ...)` contract is
 * honoured without a MutationObserver.
 *
 *   node test/navicon-slot.test.mjs
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createAppearanceNavIcon, installAppearanceNavIcon } from '../client/src/navicon-slot.js'
import { ICON_SHAPES, ICON_VIEW_BOX } from '../client/src/navicon.js'

function fakeReact() {
  return {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children }
    },
  }
}

test('the slot icon is a 16px nested-rounded-square SVG with an active marker', function () {
  const Icon = createAppearanceNavIcon({ React: fakeReact() })
  const tree = Icon({ size: 16, active: true })
  assert.equal(tree.type, 'svg')
  assert.equal(tree.props.width, '16')
  assert.equal(tree.props.height, '16')
  assert.equal(tree.props.viewBox, ICON_VIEW_BOX)
  assert.equal(tree.props['aria-hidden'], 'true')
  assert.equal(tree.props['data-active'], 'true')
  assert.equal(tree.props['data-cds-appearance-icon'], '')
  assert.equal(tree.children.length, ICON_SHAPES.length)
  assert.deepEqual(tree.children.map(function (child) { return child.type }), ICON_SHAPES.map(function (shape) { return shape.tag }))
})

test('a slot-requested size other than 16 is honoured', function () {
  const Icon = createAppearanceNavIcon({ React: fakeReact() })
  const tree = Icon({ size: 20, active: false })
  assert.equal(tree.props.width, '20')
  assert.equal(tree.props.height, '20')
  assert.equal(tree.props['data-active'], undefined)
})

test('the official slot is preferred: the callback runs synchronously and no DOM marker starts', function () {
  const registrations = []
  let markerStarts = 0
  let injectedKey = null
  const slots = {
    inject(key, callback) {
      injectedKey = key
      return callback()
    },
    register(options) {
      registrations.push(options)
      return function dispose() {}
    },
  }
  const controller = installAppearanceNavIcon({
    slots,
    React: fakeReact(),
    labels: ['主题定制', 'Theme'],
    createMarker() {
      markerStarts += 1
      return { start() {}, stop() {} }
    },
    document: {},
  })
  assert.equal(injectedKey, 'settings.section.icon')
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].name, 'settings.section.icon')
  assert.equal(registrations[0].id, 'appearance')
  assert.equal(controller.slotBacked(), true)
  assert.equal(markerStarts, 0, 'the DOM fallback must not run when the official slot exists')
  controller.dispose()
})

test('an older host that never declares the slot falls back to the DOM marker', async function () {
  let startedWith = null
  let stopped = 0
  const slots = {
    inject() { return function dispose() {} },
    register() { throw new Error('must not register when the slot is absent') },
  }
  const controller = installAppearanceNavIcon({
    slots,
    React: fakeReact(),
    labels: ['主题定制', 'Theme'],
    createMarker() {
      return {
        start(labelsThunk) { startedWith = labelsThunk() },
        stop() { stopped += 1 },
      }
    },
    document: {},
    fallbackDelayMs: 0,
  })
  assert.equal(controller.slotBacked(), false)
  await new Promise(function wait(resolve) { setTimeout(resolve, 5) })
  assert.deepEqual(startedWith, ['主题定制', 'Theme'])
  controller.dispose()
  assert.equal(stopped, 1, 'dispose must remove the fallback DOM marks')
})
