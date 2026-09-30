import type { YGNodeRef } from "react-nitro-ffigen/yoga";
import type { PropsWithChildren } from "react";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { View as NativeView } from "../specs/View.nitro";
import { applyYogaProps } from "../layoutProps";
import type { YogaStyleProps } from "../types/yogaProps";

export interface ViewStyle {
  backgroundColor?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: number;
  overflow?: "visible" | "hidden";
  opacity?: number;
}

export type ViewProps = PropsWithChildren<{
  layout?: YogaStyleProps;
  style?: ViewStyle;
  pointerEvents?: "auto" | "none";
  accessibilityLabel?: string;
}>;

export function applyViewStyle(view: NativeView, style: ViewStyle = {}) {
  const node = getViewYogaNode(view);
  const borderWidth = style.borderWidth ?? 0;
  yoga.YGNodeStyleSetBorder(node, yoga.YGEdgeAll, borderWidth);
  view.setBackgroundColor(style.backgroundColor ?? 0);
  view.borderRadius = style.borderRadius ?? 0;
  view.borderWidth = borderWidth;
  view.borderColor = style.borderColor ?? 0;
  view.clipsToBounds = style.overflow === "hidden";
  view.opacity = style.opacity ?? 1;
}

export const View = registerView("View", () => uiManager.createView(), {
  layout: applyYogaProps,
  style: applyViewStyle,
  pointerEvents(view, value) {
    view.userInteractionEnabled = value !== "none";
  },
  accessibilityLabel(view, value) {
    view.accessibilityLabel = value;
  },
});

export function getViewYogaNode(view: NativeView): YGNodeRef {
  // The FFI represents pointers as numbers; the native owner retains the node.
  return view.yogaNodePtr as unknown as YGNodeRef;
}
