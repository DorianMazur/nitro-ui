/// <reference path="./.build/generated/api.d.ts" />
/// <reference path="./smoke.globals.d.ts" />

const api = globalThis.yoga;
const root = api.YGNodeNew();
const child = api.YGNodeNew();
api.YGNodeStyleSetWidth(root, 200);
api.YGNodeStyleSetHeight(root, 100);
api.YGNodeStyleSetFlexDirection(root, api.YGFlexDirectionRow);
api.YGNodeStyleSetWidth(child, 50);
api.YGNodeStyleSetHeight(child, 20);
api.YGNodeInsertChild(root, child, 0);
api.YGNodeSetIsReferenceBaseline(child, false);
const initialBaseline = api.YGNodeIsReferenceBaseline(child);
api.YGNodeSetIsReferenceBaseline(child, true);
api.YGNodeCalculateLayout(root, 200, 100, api.YGDirectionLTR);

const width = api.YGNodeLayoutGetWidth(child);
const height = api.YGNodeLayoutGetHeight(child);
const left = api.YGNodeLayoutGetLeft(child);
const count = api.YGNodeGetChildCount(root);
const baseline = api.YGNodeIsReferenceBaseline(child);
api.YGNodeFreeRecursive(root);

if (width !== 50 || height !== 20 || left !== 0 || count !== 1 || initialBaseline !== false || baseline !== true) {
  throw new Error('Unexpected Yoga layout');
}
print('Yoga FFI: 50 x 20, one child, boolean round-trip passed');
