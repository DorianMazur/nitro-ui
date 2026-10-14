import type { YGNodeRef } from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";

// A view keeps the same yoga node for its whole lifetime, so we only read the
// pointer from native once. The cache also lets us find the node of a view after
// `dispose()`. At that point the native node is freed and a new view can get the
// same address, so a disposed view's pointer may only be used as a map key.
const yogaNodeCache = new WeakMap<View, YGNodeRef>();

export function getViewYogaNode(view: View): YGNodeRef {
  const cachedYogaNode = yogaNodeCache.get(view);
  if (cachedYogaNode !== undefined) {
    return cachedYogaNode;
  }
  // TODO: We can't use the JSIConverter yet with swift,
  // so the yoga node is passed to us as a pointer address as number.
  // But actually tht YGNodeRef type we use with shermes yoga is also just a pointer.
  const yogaNode = view.yogaNodePtr as unknown as YGNodeRef;
  yogaNodeCache.set(view, yogaNode);
  return yogaNode;
}
