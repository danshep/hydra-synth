// @ts-check
/**
 * @import {MouseEventTarget,MouseCallback,Mouse, MouseEventLike} from "./mouse-types.js"
 */
// based on https://github.com/mikolalysenko/mouse-change

export default mouseListen

import mouse from './mouse-event.js'

/**
 * @type {(...args: [MouseEventTarget,MouseCallback]|[MouseCallback]|[]) => Mouse}
 */
function mouseListen(elementArg, callback) {
  if(typeof elementArg === 'function') {
    callback = elementArg;
    elementArg = undefined;
  }
  var element = elementArg || window;
  var buttonState = 0
  var x = 0
  var y = 0
  var mods = {
    shift: false,
    alt: false,
    control: false,
    meta: false
  }
  var attached = false

  /**
   * @param {MouseEventLike} ev 
   * @returns 
   */
  function updateMods (ev) {
    var changed = false
    if ('altKey' in ev) {
      changed = changed || ev.altKey !== mods.alt
      mods.alt = !!ev.altKey
    }
    if ('shiftKey' in ev) {
      changed = changed || ev.shiftKey !== mods.shift
      mods.shift = !!ev.shiftKey
    }
    if ('ctrlKey' in ev) {
      changed = changed || ev.ctrlKey !== mods.control
      mods.control = !!ev.ctrlKey
    }
    if ('metaKey' in ev) {
      changed = changed || ev.metaKey !== mods.meta
      mods.meta = !!ev.metaKey
    }
    return changed
  }

  /**
   * @param {number} nextButtons
   * @param {MouseEventLike} ev
   */
  function handleEvent (nextButtons, ev) {
    var nextX = mouse.x(ev)
    var nextY = mouse.y(ev)
    if ('buttons' in ev && ev.buttons !== undefined) {
      nextButtons = ev.buttons | 0
    }
    if (nextButtons !== buttonState ||
      nextX !== x ||
      nextY !== y ||
      updateMods(ev)) {
      buttonState = nextButtons | 0
      x = nextX || 0
      y = nextY || 0
      if(callback) callback(buttonState, x, y, mods)
    }
  }

  /**
   * @param {MouseEventLike} ev 
   */
  function clearState (ev) {
    handleEvent(0, ev)
  }

  function handleBlur () {
    if (buttonState ||
      x ||
      y ||
      mods.shift ||
      mods.alt ||
      mods.meta ||
      mods.control) {
      x = y = 0
      buttonState = 0
      mods.shift = mods.alt = mods.control = mods.meta = false
      if(callback) callback(0, 0, 0, mods)
    }
  }

  /**
   * @param {MouseEventLike} ev 
   */
  function handleMods (ev) {
    if (updateMods(ev)) {
      if(callback) callback(buttonState, x, y, mods)
    }
  }

  /**
   * @param {MouseEventLike} ev 
   */
  function handleMouseMove (ev) {
    if (mouse.buttons(ev) === 0) {
      handleEvent(0, ev)
    } else {
      handleEvent(buttonState, ev)
    }
  }

  /**
   * @param {MouseEventLike} ev 
   */
  function handleMouseDown (ev) {
    handleEvent(buttonState | mouse.buttons(ev), ev)
  }

  /**
   * @param {MouseEventLike} ev 
   */
  function handleMouseUp (ev) {
    handleEvent(buttonState & ~mouse.buttons(ev), ev)
  }

  function attachListeners () {
    if (attached) {
      return
    }
    attached = true

    element.addEventListener('mousemove', handleMouseMove)

    element.addEventListener('mousedown', handleMouseDown)

    element.addEventListener('mouseup', handleMouseUp)

    element.addEventListener('mouseleave', clearState)
    element.addEventListener('mouseenter', clearState)
    element.addEventListener('mouseout', clearState)
    element.addEventListener('mouseover', clearState)

    element.addEventListener('blur', handleBlur)

    element.addEventListener('keyup', handleMods)
    element.addEventListener('keydown', handleMods)
    element.addEventListener('keypress', handleMods)

    if (element !== window) {
      window.addEventListener('blur', handleBlur)

      window.addEventListener('keyup', handleMods)
      window.addEventListener('keydown', handleMods)
      window.addEventListener('keypress', handleMods)
    }
  }

  function detachListeners () {
    if (!attached) {
      return
    }
    attached = false

    element.removeEventListener('mousemove', handleMouseMove)

    element.removeEventListener('mousedown', handleMouseDown)

    element.removeEventListener('mouseup', handleMouseUp)

    element.removeEventListener('mouseleave', clearState)
    element.removeEventListener('mouseenter', clearState)
    element.removeEventListener('mouseout', clearState)
    element.removeEventListener('mouseover', clearState)

    element.removeEventListener('blur', handleBlur)

    element.removeEventListener('keyup', handleMods)
    element.removeEventListener('keydown', handleMods)
    element.removeEventListener('keypress', handleMods)

    if (element !== window) {
      window.removeEventListener('blur', handleBlur)

      window.removeEventListener('keyup', handleMods)
      window.removeEventListener('keydown', handleMods)
      window.removeEventListener('keypress', handleMods)
    }
  }

  // Attach listeners
  attachListeners()

  return {
    element: element,
    get enabled() { return attached },
    /**
     * @param {boolean} f
     */
    set enabled(f) {
      if (f) {
        attachListeners()
      } else {
        detachListeners()
      }
    },
    get buttons() { return buttonState },
    get x() { return x },
    get y() { return y },
    get mods() { return mods },
  }
}
