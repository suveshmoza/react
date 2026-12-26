/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

/* eslint valid-typeof: 0 */

import type {Fiber} from 'react-reconciler/src/ReactInternalTypes';

import assign from 'shared/assign';
import getEventCharCode from './getEventCharCode';

type EventInterfaceType = {
  [propName: string]: 0 | ((event: {[propName: string]: mixed, ...}) => mixed),
};

function functionThatReturnsTrue() {
  return true;
}

function functionThatReturnsFalse() {
  return false;
}

const syntheticEventPrototype = {
  // $FlowFixMe[missing-this-annot]
  preventDefault: function () {
    this.defaultPrevented = true;
    const event = this.nativeEvent;
    if (!event) {
      return;
    }

    event.preventDefault();
    this.isDefaultPrevented = functionThatReturnsTrue;
  },

  // $FlowFixMe[missing-this-annot]
  stopPropagation: function () {
    const event = this.nativeEvent;
    if (!event) {
      return;
    }

    event.stopPropagation();
    this.isPropagationStopped = functionThatReturnsTrue;
  },

  /**
   * We release all dispatched `SyntheticEvent`s after each event loop, adding
   * them back into the pool. This allows a way to hold onto a reference that
   * won't be added back into the pool.
   */
  persist: function () {
    // Modern event system doesn't use pooling.
  },

  /**
   * Checks if this event should be released back into the pool.
   *
   * @return {boolean} True if this should not be released, false otherwise.
   */
  isPersistent: functionThatReturnsTrue,
};

// This is intentionally a factory so that we have different returned constructors.
// If we had a single constructor, it would be megamorphic and engines would deopt.
function createSyntheticEvent(Interface: EventInterfaceType) {
  /**
   * Synthetic events are dispatched by event plugins, typically in response to a
   * top-level event delegation handler.
   *
   * These systems should generally use pooling to reduce the frequency of garbage
   * collection. The system should check `isPersistent` to determine whether the
   * event should be released into the pool after being dispatched. Users that
   * need a persisted event should invoke `persist`.
   *
   * Synthetic events (and subclasses) implement the DOM Level 3 Events API by
   * normalizing browser quirks. Subclasses do not necessarily have to implement a
   * DOM interface; custom application-specific events can also subclass this.
   */
  // $FlowFixMe[missing-this-annot]
  function SyntheticBaseEvent(
    reactName: string | null,
    reactEventType: string,
    targetInst: Fiber | null,
    nativeEvent: {[propName: string]: mixed, ...},
    nativeEventTarget: null | EventTarget,
  ) {
    this._reactName = reactName;
    this._targetInst = targetInst;
    this.type = reactEventType;
    this.nativeEvent = nativeEvent;
    this.target = nativeEventTarget;
    this.currentTarget = null;

    // Every event has these fields. Copy them directly so the most common
    // events do not need a dynamic lookup for each property.
    this.eventPhase = nativeEvent.eventPhase;
    this.bubbles = nativeEvent.bubbles;
    this.cancelable = nativeEvent.cancelable;
    this.timeStamp = nativeEvent.timeStamp || Date.now();
    this.defaultPrevented = nativeEvent.defaultPrevented;
    this.isTrusted = nativeEvent.isTrusted;

    for (const propName in Interface) {
      if (!Interface.hasOwnProperty(propName)) {
        continue;
      }
      const normalize = Interface[propName];
      if (normalize) {
        this[propName] = normalize(nativeEvent);
      } else {
        this[propName] = nativeEvent[propName];
      }
    }

    this.isDefaultPrevented = nativeEvent.defaultPrevented
      ? functionThatReturnsTrue
      : functionThatReturnsFalse;
    this.isPropagationStopped = functionThatReturnsFalse;
    return this;
  }

  // $FlowFixMe[prop-missing] found when upgrading Flow
  assign(SyntheticBaseEvent.prototype, syntheticEventPrototype);
  return SyntheticBaseEvent;
}

function extendInterface(
  base: EventInterfaceType | null,
  names: string,
  extra?: EventInterfaceType,
): EventInterfaceType {
  const result: EventInterfaceType = base ? assign({}, base) : {};
  if (names) {
    const list = names.split(' ');
    for (let i = 0; i < list.length; i++) {
      result[list[i]] = 0;
    }
  }
  return extra ? assign(result, extra) : result;
}

/**
 * @interface Event
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
export const SyntheticEvent: $FlowFixMe = createSyntheticEvent({});

const UIEventInterface: EventInterfaceType = extendInterface(
  null,
  'view detail',
);
export const SyntheticUIEvent: $FlowFixMe =
  createSyntheticEvent(UIEventInterface);

const ModifierEventInterface: EventInterfaceType = extendInterface(
  UIEventInterface,
  'ctrlKey shiftKey altKey metaKey',
  {getModifierState: getEventModifierState},
);

let lastMovementX;
let lastMovementY;
let lastMouseEvent: ?{[propName: string]: mixed};

/** @noinline */
function updateMouseMovementPolyfillState(event: {[propName: string]: mixed}) {
  if (event !== lastMouseEvent) {
    if (lastMouseEvent && event.type === 'mousemove') {
      // $FlowFixMe[unsafe-arithmetic] assuming this is a number
      lastMovementX = event.screenX - lastMouseEvent.screenX;
      // $FlowFixMe[unsafe-arithmetic] assuming this is a number
      lastMovementY = event.screenY - lastMouseEvent.screenY;
    } else {
      lastMovementX = 0;
      lastMovementY = 0;
    }
    lastMouseEvent = event;
  }
}

/**
 * @interface MouseEvent
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
const MouseEventInterface: EventInterfaceType = extendInterface(
  ModifierEventInterface,
  'screenX screenY clientX clientY pageX pageY button buttons relatedTarget',
  {
    movementX: function (event) {
      if ('movementX' in event) {
        return event.movementX;
      }
      updateMouseMovementPolyfillState(event);
      return lastMovementX;
    },
    movementY: function (event) {
      if ('movementY' in event) {
        return event.movementY;
      }
      // Don't need to call updateMouseMovementPolyfillState() here
      // because it's guaranteed to have already run when movementX
      // was copied.
      return lastMovementY;
    },
  },
);

export const SyntheticMouseEvent: $FlowFixMe =
  createSyntheticEvent(MouseEventInterface);

/**
 * @interface DragEvent
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
export const SyntheticDragEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(MouseEventInterface, 'dataTransfer'),
);

/**
 * @interface FocusEvent
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
export const SyntheticFocusEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(UIEventInterface, 'relatedTarget'),
);

/**
 * @interface Event
 * @see http://www.w3.org/TR/css3-animations/#AnimationEvent-interface
 * @see https://developer.mozilla.org/en-US/docs/Web/API/AnimationEvent
 */
export const SyntheticAnimationEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'animationName elapsedTime pseudoElement'),
);

/**
 * @interface Event
 * @see http://www.w3.org/TR/clipboard-apis/
 */
export const SyntheticClipboardEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'clipboardData'),
);

/**
 * @interface Event
 * @see http://www.w3.org/TR/DOM-Level-3-Events/#events-compositionevents
 */
export const SyntheticCompositionEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'data'),
);

/**
 * @interface Event
 * @see http://www.w3.org/TR/2013/WD-DOM-Level-3-Events-20131105
 *      /#events-inputevents
 */
// Happens to share the same list for now.
export const SyntheticInputEvent = SyntheticCompositionEvent;

/**
 * Normalization of deprecated HTML5 `key` values
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent#Key_names
 */
const normalizeKey = {
  Esc: 'Escape',
  Spacebar: ' ',
  Left: 'ArrowLeft',
  Up: 'ArrowUp',
  Right: 'ArrowRight',
  Down: 'ArrowDown',
  Del: 'Delete',
  Win: 'OS',
  Menu: 'ContextMenu',
  Apps: 'ContextMenu',
  Scroll: 'ScrollLock',
  MozPrintableKey: 'Unidentified',
};

/**
 * Translation from legacy `keyCode` to HTML5 `key`
 * Only special keys supported, all others depend on keyboard layout or browser
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent#Key_names
 */
const translateToKey = {
  '8': 'Backspace',
  '9': 'Tab',
  '12': 'Clear',
  '13': 'Enter',
  '16': 'Shift',
  '17': 'Control',
  '18': 'Alt',
  '19': 'Pause',
  '20': 'CapsLock',
  '27': 'Escape',
  '32': ' ',
  '33': 'PageUp',
  '34': 'PageDown',
  '35': 'End',
  '36': 'Home',
  '37': 'ArrowLeft',
  '38': 'ArrowUp',
  '39': 'ArrowRight',
  '40': 'ArrowDown',
  '45': 'Insert',
  '46': 'Delete',
  '144': 'NumLock',
  '145': 'ScrollLock',
  '224': 'Meta',
};

/**
 * @param {object} nativeEvent Native browser event.
 * @return {string} Normalized `key` property.
 */
function getEventKey(nativeEvent: {[propName: string]: mixed}) {
  if (nativeEvent.key) {
    // Normalize inconsistent values reported by browsers due to
    // implementations of a working draft specification.

    // FireFox implements `key` but returns `MozPrintableKey` for all
    // printable characters (normalized to `Unidentified`), ignore it.
    const key =
      // $FlowFixMe[invalid-computed-prop] unable to index with a `mixed` value
      normalizeKey[nativeEvent.key] || nativeEvent.key;
    if (key !== 'Unidentified') {
      return key;
    }
  }

  // Browser does not implement `key`, polyfill as much of it as we can.
  if (nativeEvent.type === 'keypress') {
    const charCode = getEventCharCode(
      // $FlowFixMe[incompatible-type] unable to narrow to `KeyboardEvent`
      nativeEvent,
    );

    // The enter-key is technically both printable and non-printable and can
    // thus be captured by `keypress`, no other non-printable key should.
    return charCode === 13 ? 'Enter' : String.fromCharCode(charCode);
  }
  if (nativeEvent.type === 'keydown' || nativeEvent.type === 'keyup') {
    // While user keyboard layout determines the actual meaning of each
    // `keyCode` value, almost all function keys have a universal value.
    const code: any = nativeEvent.keyCode;
    return code >= 112 && code <= 123
      ? 'F' + (code - 111)
      : translateToKey[code] || 'Unidentified';
  }
  return '';
}

/**
 * Translation from modifier key to the associated property in the event.
 * @see http://www.w3.org/TR/DOM-Level-3-Events/#keys-Modifiers
 */
const modifierKeyToProp = {
  Alt: 'altKey',
  Control: 'ctrlKey',
  Meta: 'metaKey',
  Shift: 'shiftKey',
};

// Older browsers (Safari <= 10, iOS Safari <= 10.2) do not support
// getModifierState. If getModifierState is not supported, we map it to a set of
// modifier keys exposed by the event. In this case, Lock-keys are not supported.
// $FlowFixMe[missing-local-annot]
// $FlowFixMe[missing-this-annot]
function modifierStateGetter(keyArg) {
  const syntheticEvent = this;
  const nativeEvent = syntheticEvent.nativeEvent;
  if (nativeEvent.getModifierState) {
    return nativeEvent.getModifierState(keyArg);
  }
  const keyProp = modifierKeyToProp[keyArg];
  return keyProp ? !!nativeEvent[keyProp] : false;
}

function getEventModifierState(nativeEvent: {[propName: string]: mixed}) {
  return modifierStateGetter;
}

function getKeyCharCode(event: {[propName: string]: mixed}) {
  // `charCode` is the result of a KeyPress event and represents the value of
  // the actual printable character.
  return event.type === 'keypress'
    ? getEventCharCode(
        // $FlowFixMe[incompatible-type] unable to narrow to `KeyboardEvent`
        event,
      )
    : 0;
}

function getKeyCode(event: {[propName: string]: mixed}) {
  // `keyCode` is the result of a KeyDown/Up event and represents the value of
  // physical keyboard key.
  return event.type === 'keydown' || event.type === 'keyup' ? event.keyCode : 0;
}

/**
 * @interface KeyboardEvent
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
export const SyntheticKeyboardEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(ModifierEventInterface, 'code location repeat locale', {
    key: getEventKey,
    // Legacy Interface
    charCode: getKeyCharCode,
    keyCode: getKeyCode,
    which: function (event: {[propName: string]: mixed}) {
      return getKeyCharCode(event) || getKeyCode(event);
    },
  }),
);

/**
 * @interface PointerEvent
 * @see http://www.w3.org/TR/pointerevents/
 */
export const SyntheticPointerEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(
    MouseEventInterface,
    'pointerId width height pressure tangentialPressure tiltX tiltY twist pointerType isPrimary',
  ),
);

/**
 * @interface SubmitEvent
 * @see https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#the-submitevent-interface
 */
export const SyntheticSubmitEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'submitter'),
);

/**
 * @interface TouchEvent
 * @see http://www.w3.org/TR/touch-events/
 */
export const SyntheticTouchEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(
    ModifierEventInterface,
    'touches targetTouches changedTouches',
  ),
);

/**
 * @interface Event
 * @see http://www.w3.org/TR/2009/WD-css3-transitions-20090320/#transition-events-
 * @see https://developer.mozilla.org/en-US/docs/Web/API/TransitionEvent
 */
export const SyntheticTransitionEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'propertyName elapsedTime pseudoElement'),
);

/**
 * @interface WheelEvent
 * @see http://www.w3.org/TR/DOM-Level-3-Events/
 */
export const SyntheticWheelEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(MouseEventInterface, 'deltaX deltaY deltaZ deltaMode'),
);

export const SyntheticToggleEvent: $FlowFixMe = createSyntheticEvent(
  extendInterface(null, 'newState oldState source'),
);
