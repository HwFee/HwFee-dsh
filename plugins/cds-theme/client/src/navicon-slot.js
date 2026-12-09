/**
 * The 「主题定制 / Theme」 settings-nav icon as a real slot contribution.
 *
 * `settings.section.icon` is the host's official seat for a settings page's
 * nav glyph. It is a list slot addressed by the section id:
 *
 *   renderSlot('settings.section.icon', { size: 16, active }, {
 *     only: row.id, fallback: navIcon(row.id),
 *   })
 *
 * so registering the same id as our `settings.section` entry makes the outlet
 * render this component instead of the fallback gear. The geometry is shared
 * with `navicon.js` (the same nested rounded squares) so the old DOM marker and
 * the new slot draw the identical glyph.
 */

import { ICON_SHAPES, ICON_STROKE, ICON_VIEW_BOX, createAppearanceIconMarker } from './navicon.js'

/**
 * Build the React icon component for one React instance.
 *
 * @param {object} deps
 * @param {object} deps.React the host React module
 * @returns {Function} the slot component
 */
export function createAppearanceNavIcon({ React }) {
  const h = React.createElement

  /**
   * @param {object} props slot owner props
   * @param {number} props.size requested square edge
   * @param {boolean} props.active whether the section is selected
   * @returns {object} the SVG element
   */
  return function AppearanceNavIcon(props) {
    const size = typeof props.size === 'number' && props.size > 0 ? props.size : 16
    const strokeWidth = ICON_STROKE.medium
    return h('svg', {
      width: String(size),
      height: String(size),
      viewBox: ICON_VIEW_BOX,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: strokeWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      xmlns: 'http://www.w3.org/2000/svg',
      'data-cds-appearance-icon': '',
      'data-active': props.active === true ? 'true' : undefined,
    }, ...ICON_SHAPES.map(function (shape, index) {
      return h(shape.tag, Object.assign({ key: index }, shape.attrs))
    }))
  }
}

/**
 * Install the nav icon through the official slot, with a bounded feature-
 * detection fallback to the legacy DOM marker.
 *
 * `slots.inject(key, cb)` runs `cb` synchronously when the key is already
 * declared. That synchronous execution is the capability probe: a callback
 * that ran means `settings.section.icon` exists, so the DOM fallback never
 * starts. On an older host the callback never runs and a zero-delay timer
 * starts `createAppearanceIconMarker`. If the declaration arrives late, the
 * registered icon stops and removes any fallback marks it made.
 *
 * @param {object} deps
 * @param {object} deps.slots the host slots service
 * @param {object} deps.React the host React module
 * @param {string[]} deps.labels the section label in every UI language
 * @param {object} [deps.document] the document (only needed for the fallback)
 * @param {Function} [deps.createMarker] marker factory override (tests)
 * @param {Function} [deps.warn] warning sink
 * @param {number} [deps.fallbackDelayMs] zero by default: the probe is synchronous
 * @returns {{ dispose: () => void, slotBacked: () => boolean }}
 */
export function installAppearanceNavIcon(deps) {
  const slots = deps.slots
  const doc = deps.document
  const labels = Array.isArray(deps.labels) ? deps.labels : []
  const warn = typeof deps.warn === 'function' ? deps.warn : function () {}
  const createMarker = typeof deps.createMarker === 'function' ? deps.createMarker : createAppearanceIconMarker
  const fallbackDelayMs = typeof deps.fallbackDelayMs === 'number' ? deps.fallbackDelayMs : 0
  const sectionId = typeof deps.sectionId === 'string' && deps.sectionId !== '' ? deps.sectionId : 'appearance'
  let marker = null
  let iconRegistered = false
  let injectOff = null
  const stopFallback = function () {
    if (marker === null) return
    marker.stop()
    marker = null
  }
  const startFallback = function () {
    if (iconRegistered || marker !== null || doc === undefined) return
    marker = createMarker(doc)
    marker.start(function () { return labels })
  }
  try {
    injectOff = slots.inject('settings.section.icon', function () {
      try {
        const off = slots.register({
          name: 'settings.section.icon',
          id: sectionId,
        }, createAppearanceNavIcon({ React: deps.React }))
        iconRegistered = true
        stopFallback()
        return off
      } catch (error) {
        warn('settings.section.icon registration failed; using the DOM fallback')
        startFallback()
        return function () {}
      }
    })
  } catch (error) {
    startFallback()
  }
  const timer = setTimeout(function () {
    if (!iconRegistered) startFallback()
  }, fallbackDelayMs)
  return {
    dispose: function () {
      clearTimeout(timer)
      if (typeof injectOff === 'function') injectOff()
      stopFallback()
    },
    slotBacked: function () { return iconRegistered },
  }
}
