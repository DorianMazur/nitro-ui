import type { YogaStyleProps } from "../types/YogaStyleProps";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerBuiltInView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { ColorValue } from "../ColorValue";

export interface ScrollViewProps extends ViewProps<ColorValue> {}

const ScrollViewHostComponent = registerBuiltInView(
  "ScrollView",
  { ...viewPropsSetters },
);

const defaultLayout: YogaStyleProps = {
  // w/o this the scroll view view would equal content size, which would prevent it from scrolling
  flex: 1,
  overflow: "hidden",
};
export function ScrollView({layout, ...props}: ScrollViewProps) {
  return (
    <ScrollViewHostComponent
      layout={{
        ...defaultLayout,
        ...layout,
      }}
      {...props}
    />
  );
}
