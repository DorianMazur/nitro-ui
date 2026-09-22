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

export function applyYogaProps<Key extends keyof YogaStyleValues>(
  view: View,
  props: Partial<Pick<YogaStyleValues, Key>> | undefined,
): void {
  for (const key in props) {
    const value = props[key];
    if (value === undefined) {
      continue;
    }
    const setter = yogaPropSetters[key];
    setter(view, value);
  }
}
