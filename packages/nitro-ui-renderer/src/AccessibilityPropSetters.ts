import { applyStyleProps } from "./StylePropSetters";
import type { PropSetter } from "./PropSetter";
import type { AccessibilityCheckedState, View } from "./specs/View.nitro";
import type { AccessibilityState } from "./types/AccessibilityProps";

function toCheckedState(checked: AccessibilityState["checked"]): AccessibilityCheckedState | undefined {
  if (checked === undefined) {
    return undefined;
  }
  if (checked === "mixed") {
    return "mixed";
  }
  return checked ? "checked" : "unchecked";
}

const accessibilityStatePropSetters = new Map<keyof AccessibilityState, PropSetter<View, AccessibilityState, PropertyKey>>([
  ["disabled", (view, state) => { view.accessibilityDisabled = state.disabled ?? false; }],
  ["selected", (view, state) => { view.accessibilitySelected = state.selected ?? false; }],
  ["checked", (view, state) => { view.accessibilityChecked = toCheckedState(state.checked); }],
  ["expanded", (view, state) => { view.accessibilityExpanded = state.expanded; }],
  ["busy", (view, state) => { view.accessibilityBusy = state.busy ?? false; }],
]);

/** Updates only the state fields that changed, like `style`, so inline objects stay cheap. */
export function applyAccessibilityState(
  view: View,
  state: AccessibilityState | undefined,
  previousState: AccessibilityState | undefined,
): void {
  applyStyleProps(view, state, previousState, accessibilityStatePropSetters);
}
