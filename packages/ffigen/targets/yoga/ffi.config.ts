import { resolve } from 'node:path';
import type { TargetConfig } from '../../src/build';

export const yogaRoot = resolve(import.meta.dir, 'upstream');

export default {
  name: 'yoga',
  header: 'yoga/Yoga.h',
  clangArgs: ['-I', yogaRoot],
  outDir: 'Generated',
  native: {
    sourceDir: 'upstream/yoga',
    target: 'yogacore',
  },
  functions: [
    'YGNodeNew',
    'YGNodeFreeRecursive',
    'YGNodeInsertChild',
    'YGNodeGetChildCount',
    'YGNodeRemoveChild',
    'YGNodeGetChild',
    'YGNodeStyleSetWidth',
    'YGNodeStyleSetHeight',
    'YGNodeStyleSetFlex',
    'YGNodeStyleSetMargin',
    'YGNodeStyleSetMarginAuto',
    'YGNodeStyleSetJustifyContent',
    'YGNodeStyleSetAlignItems',
    'YGNodeStyleSetAlignSelf',
    'YGNodeStyleSetFlexDirection',
    'YGNodeCalculateLayout',
    'YGNodeGetHasNewLayout',
    'YGNodeSetHasNewLayout',
    'YGNodeLayoutGetWidth',
    'YGNodeLayoutGetHeight',
    'YGNodeLayoutGetLeft',
    'YGNodeLayoutGetTop',
    'YGNodeSetIsReferenceBaseline',
    'YGNodeIsReferenceBaseline',
  ],
} satisfies TargetConfig;
