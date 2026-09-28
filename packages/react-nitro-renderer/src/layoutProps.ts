import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
} from "react-nitro-ffigen/yoga";
import type { View } from "./specs/View.nitro";
import type { YogaStyleProps } from "./types/yogaProps";
import { getViewYogaNode } from "./components/View";

type YogaStyleValues = Required<YogaStyleProps>;

const flexDirectionMap: Record<
  YogaStyleValues["flexDirection"],
  YGFlexDirection
> = {
  column: yoga.YGFlexDirectionColumn,
  "column-reverse": yoga.YGFlexDirectionColumnReverse,
  row: yoga.YGFlexDirectionRow,
  "row-reverse": yoga.YGFlexDirectionRowReverse,
};

const alignItemsMap: Record<YogaStyleValues["alignItems"], YGAlign> = {
  "flex-start": yoga.YGAlignFlexStart,
  center: yoga.YGAlignCenter,
  "flex-end": yoga.YGAlignFlexEnd,
  stretch: yoga.YGAlignStretch,
  baseline: yoga.YGAlignBaseline,
};

// Only alignSelf supports inheriting the parent's alignItems through "auto".
const alignSelfMap: Record<YogaStyleValues["alignSelf"], YGAlign> = {
  auto: yoga.YGAlignAuto,
  ...alignItemsMap,
};

const justifyContentMap: Record<YogaStyleValues["justifyContent"], YGJustify> =
  {
    "flex-start": yoga.YGJustifyFlexStart,
    center: yoga.YGJustifyCenter,
    "flex-end": yoga.YGJustifyFlexEnd,
    "space-between": yoga.YGJustifySpaceBetween,
    "space-around": yoga.YGJustifySpaceAround,
    "space-evenly": yoga.YGJustifySpaceEvenly,
  };

export const yogaPropSetters: {
  [Key in keyof YogaStyleValues]: (
    view: View,
    value: YogaStyleValues[Key],
  ) => void;
} = {
  flexGrow(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlexGrow(node, value);
  },
  flexShrink(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlexShrink(node, value);
  },
  minWidth(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetMinWidth(node, value);
  },
  minHeight(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetMinHeight(node, value);
  },
  maxWidth(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetMaxWidth(node, value);
  },
  maxHeight(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetMaxHeight(node, value);
  },
  top(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPosition(node, yoga.YGEdgeTop, value);
  },
  right(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPosition(node, yoga.YGEdgeRight, value);
  },
  bottom(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPosition(node, yoga.YGEdgeBottom, value);
  },
  left(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPosition(node, yoga.YGEdgeLeft, value);
  },
  padding(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPadding(node, yoga.YGEdgeAll, value);
  },
  paddingTop(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPadding(node, yoga.YGEdgeTop, value);
  },
  paddingRight(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPadding(node, yoga.YGEdgeRight, value);
  },
  paddingBottom(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPadding(node, yoga.YGEdgeBottom, value);
  },
  paddingLeft(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetPadding(node, yoga.YGEdgeLeft, value);
  },
  position(view, value) {
    const node = getViewYogaNode(view);
    const type = value === 'absolute' ? yoga.YGPositionTypeAbsolute : yoga.YGPositionTypeRelative;
    yoga.YGNodeStyleSetPositionType(node, type);
  },
  gap(view, value) {
    const node = getViewYogaNode(view);
    yoga.YGNodeStyleSetGap(node, yoga.YGGutterAll, value);
  },
  flex(view, flex) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
  },
  flexDirection(view, flexDirectionRaw) {
    const flexDirection = flexDirectionMap[flexDirectionRaw];
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
  },
  justifyContent(view, justifyContentRaw) {
    const justifyContent = justifyContentMap[justifyContentRaw];
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
  },
  alignItems(view, alignItemsRaw) {
    const alignItems = alignItemsMap[alignItemsRaw];
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
  },
  alignSelf(view, alignSelfRaw) {
    const alignSelf = alignSelfMap[alignSelfRaw];
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
  },
  width(view, width) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetWidth(viewYogaNode, width);
  },
  height(view, height) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetHeight(viewYogaNode, height);
  },
  margin(view, margin) {
    const viewYogaNode = getViewYogaNode(view);
    if (margin === "auto") {
      yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeAll);
    } else {
      yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeAll, margin);
    }
  },
  marginTop(view, marginTop) {
    const viewYogaNode = getViewYogaNode(view);
    if (marginTop === "auto") {
      yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeTop);
    } else {
      yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeTop, marginTop);
    }
  },
  marginBottom(view, marginBottom) {
    const viewYogaNode = getViewYogaNode(view);
    if (marginBottom === "auto") {
      yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeBottom);
    } else {
      yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeBottom, marginBottom);
    }
  },
  marginLeft(view, marginLeft) {
    const viewYogaNode = getViewYogaNode(view);
    if (marginLeft === "auto") {
      yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeLeft);
    } else {
      yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeLeft, marginLeft);
    }
  },
  marginRight(view, marginRight) {
    const viewYogaNode = getViewYogaNode(view);
    if (marginRight === "auto") {
      yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeRight);
    } else {
      yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeRight, marginRight);
    }
  },
};

const previousLayouts = new WeakMap<View, YogaStyleProps>();
const defaults: YogaStyleValues = {
  flex: NaN, flexGrow: NaN, flexShrink: NaN,
  width: NaN, height: NaN, minWidth: NaN, minHeight: NaN, maxWidth: NaN, maxHeight: NaN,
  position: 'relative', top: NaN, right: NaN, bottom: NaN, left: NaN,
  padding: 0, paddingTop: NaN, paddingRight: NaN, paddingBottom: NaN, paddingLeft: NaN,
  gap: 0, margin: 0, marginTop: NaN, marginRight: NaN, marginBottom: NaN, marginLeft: NaN,
  flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', alignSelf: 'auto',
};

function setYogaProp<Key extends keyof YogaStyleValues>(view: View, key: Key, value: YogaStyleValues[Key]) {
  const setter = yogaPropSetters[key];
  setter(view, value);
}

export function applyYogaProps(view: View, props: YogaStyleProps = {}): void {
  const previous = previousLayouts.get(view);
  for (const rawKey in previous) {
    const key = rawKey as keyof YogaStyleValues;
    if (props[key] !== undefined) { continue; }
    setYogaProp(view, key, defaults[key]);
  }
  for (const rawKey in props) {
    const key = rawKey as keyof YogaStyleValues;
    const value = props[key] ?? defaults[key];
    setYogaProp(view, key, value);
  }
  previousLayouts.set(view, props);
}
