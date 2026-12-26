/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

import {getFiberCurrentPropsFromNode} from '../client/ReactDOMComponentTree';
import {
  hasSameField,
  isCheckable,
  wasChanged,
} from '../client/inputValueTracking';
import {enqueueStateRestore} from './ReactDOMControlledComponent';
import {batchedUpdates} from './ReactDOMUpdateBatching';
import {enableHydrationChangeEvent} from 'shared/ReactFeatureFlags';

type HydratingChangeHooks = {
  isChangingNow: (field: any) => boolean,
  onChangingField: (field: any) => void,
  hasWaitingChange: (field: any) => boolean,
  finishSelectChange: (field: any) => boolean,
};

// Null until hydrateRoot runs so createRoot bundles can tree-shake hydration event tracking.
let hydratingChangeHooks: null | HydratingChangeHooks = null;

export function setHydratingChangeHooks(hooks: HydratingChangeHooks): void {
  hydratingChangeHooks = hooks;
}

// Fields that changed without an event that React could hear: someone changed them
// before they hydrated, or the browser restored them. The app hears about each of
// them once.
const missedChanges: Set<any> = new Set();
// The fields that weren't written, because a person or the browser changed them and React
// doesn't know about it yet. See isChanging.
const unwrittenFields: Set<any> = new Set();

export function hasUnwrittenFields(): boolean {
  return unwrittenFields.size > 0;
}

export function restoreLater(field: any): true {
  unwrittenFields.add(field);
  return true;
}

// Those that still can't be written are added again.
export function restoreUnwrittenFields(): void {
  if (unwrittenFields.size > 0) {
    batchedUpdates(() => {
      unwrittenFields.forEach(enqueueStateRestore);
      unwrittenFields.clear();
    });
  }
}

export function finishSelectChange(field: any): boolean {
  return (
    hydratingChangeHooks !== null &&
    hydratingChangeHooks.finishSelectChange(field)
  );
}

export function queueChangeEvent(field: any): void {
  if (
    enableHydrationChangeEvent &&
    // For radio buttons, the change event only fires on the selected one.
    (field.type !== 'radio' || field.checked)
  ) {
    const hooks = hydratingChangeHooks;
    if (hooks !== null && hooks.isChangingNow(field)) {
      hooks.onChangingField(field);
    } else {
      missedChanges.add(field);
    }
  }
}

// Whether the app still has to hear about a change of this field.
export function hasMissedChange(node: any): boolean {
  const hooks = hydratingChangeHooks;
  return (
    (hooks !== null &&
      (hooks.isChangingNow(node) || hooks.hasWaitingChange(node))) ||
    hasSameField(missedChanges, node)
  );
}

export function dispatchChangeEvent(field: any): void {
  // An element only takes events of its own window.
  const view: any = field.ownerDocument.defaultView || window;
  const dispatch = (type: string, Constructor: any, cancelable: boolean) => {
    field.dispatchEvent(new Constructor(type, {bubbles: true, cancelable}));
  };
  if (isCheckable(field)) {
    // Checkboxes always fire a click event regardless of how the change was made.
    // The browser also changes the checkbox then, and fires the other events. So
    // first go back to how it was, or that would undo what the user did.
    field.checked = !field.checked;
    dispatch('click', view.PointerEvent || view.MouseEvent, true);
    return;
  }
  if (field.nodeName !== 'SELECT') {
    dispatch('input', view.InputEvent, false);
  }
  dispatch('change', view.Event, false);
}

let isReplaying = false;

export function replayChangeEvents(): void {
  if (isReplaying) {
    // An event can hydrate more. Those fields come after the ones that are queued.
    return;
  }
  isReplaying = true;
  try {
    missedChanges.forEach(field => {
      missedChanges.delete(field);
      dispatchChangeEvent(field);
      // The event may not have got to React, for example if the field was removed or
      // disabled by an event before it. And it only restores its own radio group.
      restoreUnwrittenFields();
    });
  } finally {
    isReplaying = false;
  }
}

/**
 * After going back to a page, reloading it or duplicating a tab, the browser fills in
 * what was in the fields. Chromium only does that once the page has loaded, right
 * before this event, and doesn't fire events for the fields. Another copy of React on
 * the page does this for its own fields.
 */
export function listenToRestoredFields(ownerDocument: Document): void {
  const ownerWindow = ownerDocument.defaultView;
  if (enableHydrationChangeEvent && ownerWindow) {
    ownerWindow.addEventListener('pageshow', () => {
      ownerDocument.querySelectorAll('input,textarea,select').forEach(field => {
        if (getFiberCurrentPropsFromNode(field as any) && wasChanged(field)) {
          queueChangeEvent(field);
        }
      });
      replayChangeEvents();
    });
  }
}
