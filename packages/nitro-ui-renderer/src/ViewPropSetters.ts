import { applyLayoutProps } from "./LayoutPropSetters";
import { applyStyleProps, stylePropSetters } from "./StylePropSetters";
import type { SharedStyleProps } from "./components/View";
import type { GestureRecognizer } from "./specs/Gestures/GestureRecognizer.nitro";
import type { LayoutStyleProps } from "./types/LayoutStyleProps";
import type { View } from "./specs/View.nitro";
import type { ColorValue } from "./ColorValue";
import type { AccessibilityProps } from "./types/AccessibilityProps";
import { applyAccessibilityState, applyAccessibilityValue } from "./AccessibilityPropSetters";

export type ViewProps<Background = ColorValue> = AccessibilityProps & {
  layout?: LayoutStyleProps;
  style?: SharedStyleProps<Background>;

  // Gestures:
  /** Recognizers attached to this view. Each callback receives the view as its second argument. */
  gestureRecognizers?: GestureRecognizer[];
  isUserInteractionEnabled?: boolean
}

export const viewPropsSetters: {
  [propName in keyof ViewProps]: (
    view: View,
    value: ViewProps[propName],
    previousValue?: ViewProps[propName],
  ) => void
} = {
  layout: applyLayoutProps,
  style: (view, style, previousStyle) => {
    applyStyleProps(view, style, previousStyle, stylePropSetters);
  },
  gestureRecognizers: (view, value) => {
    view.setGestureRecognizers(value)
  },
  isUserInteractionEnabled: (view: View, value?: boolean) => {
    view.isUserInteractionEnabled = value ?? true
  },
  accessible: (view, value) => {
    view.accessible = value ?? false
  },
  accessibilityLabel: (view, value) => {
    view.accessibilityLabel = value
  },
  accessibilityHint: (view, value) => {
    view.accessibilityHint = value
  },
  accessibilityRole: (view, value) => {
    view.accessibilityRole = value
  },
  accessibilityState: applyAccessibilityState,
  accessibilityHidden: (view, value) => {
    view.accessibilityHidden = value ?? false
  },
  accessibilityValue: applyAccessibilityValue,
};
