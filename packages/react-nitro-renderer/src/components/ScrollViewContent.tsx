import { viewPropsSetters } from "../ViewPropSetters";
import { registerBuiltInView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { ColorValue } from "../ColorValue";

export interface ScrollViewContentProps extends ViewProps<ColorValue> {}

export const ScrollViewContent = registerBuiltInView(
  "ScrollViewContent",
  viewPropsSetters,
);
