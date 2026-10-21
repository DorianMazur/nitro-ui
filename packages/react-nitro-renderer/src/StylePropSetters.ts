import type { StyleProps, ViewValueStyleProps } from "./components/View";
import type { ViewValue } from "./animations/ViewValue";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import { groupPropSetter, type PropSetter } from "./PropSetter";
import { arePropArraysEqual } from "./utils/arePropArraysEqual";

type StylePropSetter = PropSetter<View, ViewValueStyleProps>;

const StrictMap: StrictMap<keyof StyleProps, StylePropSetter> = Map;

const emptyStyleProps: ViewValueStyleProps = {};

function resolveStyleNumber(
  _view: View,
  _propName: keyof StyleProps,
  value: number | ViewValue | undefined,
  previousValue?: number | ViewValue,
): number | undefined {
  if (typeof value === "object" || typeof previousValue === "object") {
    // TODO: Bind ViewValue and detach any previous binding.
    throw new Error("ViewValue style bindings are not implemented.");
  }
  return value;
}

const translationPropSetter = groupPropSetter<View, ViewValueStyleProps>(
  ["translateX", "translateY", "translateZ"],
  (view, props, _propName, previousProps) => {
    const translateXValue = resolveStyleNumber(
      view,
      "translateX",
      props.translateX,
      previousProps?.translateX,
    );
    const translateYValue = resolveStyleNumber(
      view,
      "translateY",
      props.translateY,
      previousProps?.translateY,
    );
    const translateZValue = resolveStyleNumber(
      view,
      "translateZ",
      props.translateZ,
      previousProps?.translateZ,
    );
    const translateX = translateXValue ?? 0;
    const translateY = translateYValue ?? 0;
    const translateZ = translateZValue ?? 0;
    view.setTranslation(translateX, translateY, translateZ);
  },
);

const scalePropSetter = groupPropSetter<View, ViewValueStyleProps>(
  ["scale", "scaleX", "scaleY", "scaleZ"],
  (view, props, _propName, previousProps) => {
    const scaleValue = resolveStyleNumber(
      view,
      "scale",
      props.scale,
      previousProps?.scale,
    );
    const scaleXValue = resolveStyleNumber(
      view,
      "scaleX",
      props.scaleX,
      previousProps?.scaleX,
    );
    const scaleYValue = resolveStyleNumber(
      view,
      "scaleY",
      props.scaleY,
      previousProps?.scaleY,
    );
    const scaleZValue = resolveStyleNumber(
      view,
      "scaleZ",
      props.scaleZ,
      previousProps?.scaleZ,
    );
    const scale = scaleValue ?? 1;
    const scaleX = scaleXValue ?? scale;
    const scaleY = scaleYValue ?? scale;
    const scaleZ = scaleZValue ?? scale;
    view.setScale(scaleX, scaleY, scaleZ);
  },
);

export const DEFAULTS = {
  opacity: 1,
  cornerRadius: 0,
  cornerCurve: "circular",
} as const;

export const stylePropSetters = new StrictMap([
  [
    "backgroundColor",
    (view, props, _propName, previousProps) => {
      const backgroundColor = resolveStyleNumber(
        view,
        "backgroundColor",
        props.backgroundColor,
        previousProps?.backgroundColor,
      );
      if (backgroundColor == null) {
        // TODO: Allow clearing backgroundColor when the prop is removed.
        return;
      }
      view.setBackgroundColor(backgroundColor);
    },
  ],
  [
    "opacity",
    (view, props, _propName, previousProps) => {
      const opacity = resolveStyleNumber(
        view,
        "opacity",
        props.opacity,
        previousProps?.opacity,
      );
      view.opacity = opacity ?? DEFAULTS.opacity;
    },
  ],
  [
    "borderColor",
    (view, props, _propName, previousProps) => {
      const borderColor = resolveStyleNumber(
        view,
        "borderColor",
        props.borderColor,
        previousProps?.borderColor,
      );
      view.setBorderColor(borderColor);
    },
  ],
  [
    "cornerRadius",
    (view, props, _propName, previousProps) => {
      const cornerRadius = resolveStyleNumber(
        view,
        "cornerRadius",
        props.cornerRadius,
        previousProps?.cornerRadius,
      );
      view.cornerRadius = cornerRadius ?? DEFAULTS.cornerRadius;
    },
  ],
  [
    "maskedCorners",
    (view, props) => {
      view.maskedCorners = props.maskedCorners ?? [
        "topLeft",
        "topRight",
        "bottomLeft",
        "bottomRight",
      ];
    },
  ],
  [
    "cornerCurve",
    (view, props) => {
      view.cornerCurve = props.cornerCurve ?? DEFAULTS.cornerCurve;
    },
  ],
  ["translateX", translationPropSetter],
  ["translateY", translationPropSetter],
  ["translateZ", translationPropSetter],
  ["scale", scalePropSetter],
  ["scaleX", scalePropSetter],
  ["scaleY", scalePropSetter],
  ["scaleZ", scalePropSetter],
]);

export function applyStyleProps(
  view: View,
  props: ViewValueStyleProps | undefined,
  previousProps?: ViewValueStyleProps,
): void {
  if (props === previousProps) {
    return;
  }
  const nextProps = props ?? emptyStyleProps;
  let key: keyof StyleProps;
  // A performance benchmark showed that Hermes favored scanning present keys
  // over Object.keys() allocations or checking every supported prop.
  for (key in nextProps) {
    const value = nextProps[key];
    const previousValue = previousProps?.[key];
    if (value === previousValue) {
      continue;
    }
    const isArray = Array.isArray(value);
    const wasArray = Array.isArray(previousValue);
    if (isArray && wasArray) {
      const sameArray = arePropArraysEqual(value, previousValue);
      if (sameArray) {
        continue;
      }
    }
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    setter(view, nextProps, key, previousProps);
  }

  // Apply removed style prop values next:
  if (previousProps == null) {
    return;
  }
  for (key in previousProps) {
    if (key in nextProps || previousProps[key] === undefined) {
      continue;
    }
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    // we always pass the full style object
    // in this case the prop exists on the previousProps but not in nextProps, so the read here will be "undefined"
    setter(view, nextProps, key, previousProps);
  }
}
