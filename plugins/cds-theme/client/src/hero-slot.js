/**
 * The hero greeting through the host's official HOC slot.
 *
 * 0.4.1-alpha.1 declares `conversation.hero.headline` as an inline hoc slot around
 * the standalone blank-home headline. A layer can clone that headline span and
 * add our own `data-cds-greeting-slot` attribute — no structural lookup, no
 * MutationObserver, and no element added to the host's layout.
 *
 * Older hosts do not declare the slot. They keep the structural DOM marker in
 * hero.js as a feature-detected fallback, with its own distinct attribute so
 * stopping the fallback can never strip the official layer's mark.
 */

import { createGreetingMarker } from './hero.js'

/** Host slot key for the default headline text. */
export const GREETING_SLOT_KEY = 'conversation.hero.headline'

/** Attribute the official layer adds to the headline span (fallback uses data-cds-greeting). */
export const GREETING_SLOT_ATTR = 'data-cds-greeting-slot'

/**
 * Build the HOC layer. It clones the owner's single React element in place, so
 * the headline keeps the host's own node and creates no wrapper box. Multiple
 * or non-element children fall back to a plain inline span.
 *
 * @param {{ React: object }} deps the host React module
 * @returns {Function} the hoc component
 */
export function createGreetingLayer({ React }) {
  if (!React || typeof React.createElement !== 'function') {
    throw new TypeError('createGreetingLayer needs a React instance')
  }
  return function CdsGreetingLayer(props) {
    const children = props === undefined || props === null ? undefined : props.children
    if (typeof React.isValidElement === 'function'
      && typeof React.cloneElement === 'function'
      && React.isValidElement(children)) {
      return React.cloneElement(children, { [GREETING_SLOT_ATTR]: '' })
    }
    return React.createElement('span', { [GREETING_SLOT_ATTR]: '' }, children)
  }
}

/**
 * Install the official slot layer, falling back to the structural marker only
 * when the slot is unavailable or its registration fails. Mirrors the nav
 * icon's probe: `slots.inject` runs its callback synchronously when the key is
 * already declared. A zero-delay timer starts the fallback if it did not.
 *
 * @param {object} deps
 * @param {object} [deps.slots] host slots service
 * @param {object} [deps.React] host React module
 * @param {object} [deps.document] document used by the fallback marker
 * @param {Function} [deps.createMarker] fallback factory override (tests)
 * @param {Function} [deps.warn] warning sink
 * @param {number} [deps.fallbackDelayMs] defaults to 0
 * @returns {{ dispose: () => void, slotBacked: () => boolean }}
 */
export function installGreetingSlot(deps) {
  const options = deps || {}
  const slots = options.slots
  const React = options.React
  const doc = options.document !== undefined
    ? options.document
    : (typeof document === 'undefined' ? undefined : document)
  const warn = typeof options.warn === 'function' ? options.warn : function () {}
  const createMarker = typeof options.createMarker === 'function'
    ? options.createMarker
    : createGreetingMarker
  const fallbackDelayMs = typeof options.fallbackDelayMs === 'number' ? options.fallbackDelayMs : 0
  let marker = null
  let registered = false
  let injectOff = null
  let disposed = false

  function stopFallback() {
    if (marker === null) return
    const current = marker
    marker = null
    try { current.stop() } catch (error) { warn('hero fallback marker stop failed') }
  }

  function startFallback() {
    if (disposed || registered || marker !== null || doc === undefined || doc === null) return
    try {
      marker = createMarker(doc)
      marker.start()
    } catch (error) {
      marker = null
      warn('hero fallback marker failed; greeting keeps host styling')
    }
  }

  if (slots && typeof slots.inject === 'function' && typeof slots.register === 'function'
    && React && typeof React.createElement === 'function') {
    try {
      injectOff = slots.inject(GREETING_SLOT_KEY, function () {
        try {
          const off = slots.register({
            name: GREETING_SLOT_KEY,
            id: 'cds-greeting',
            // lowest order = outermost layer: our clone wraps the host's own
            // account-greeting layer too, even when that layer replaces children.
            order: -1,
          }, createGreetingLayer({ React }))
          registered = true
          stopFallback()
          return off
        } catch (error) {
          warn('conversation.hero.headline registration failed; using the DOM fallback')
          startFallback()
          return function () {}
        }
      })
    } catch (error) {
      warn('conversation.hero.headline injection failed; using the DOM fallback')
      startFallback()
    }
  }

  const timer = setTimeout(function () {
    if (!registered) startFallback()
  }, fallbackDelayMs)

  return {
    slotBacked: function () { return registered },
    dispose: function () {
      disposed = true
      clearTimeout(timer)
      if (typeof injectOff === 'function') injectOff()
      stopFallback()
    },
  }
}
