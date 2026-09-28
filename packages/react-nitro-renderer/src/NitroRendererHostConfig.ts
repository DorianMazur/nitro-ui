import createReconciler from "react-reconciler";
import type {
  YGNodeRef,
} from "react-nitro-ffigen/yoga";

import type {
  ReactNitroReconcilerHostConfig,
  ReconcilerElementType,
  ReconcilerProps,
} from "./types/shared";
import { DefaultEventPriority } from "react-reconciler/constants";
import type { View } from "./specs/View.nitro";
import { viewRegistry } from "./ViewRegistry";
import { getViewYogaNode } from "./components/View";

// React's host callbacks don't preserve the relationship between type, props,
// and instance. Erase it only here; React pairs each instance with its host type.
const reconcilerViewRegistry = viewRegistry as {
  factories: Partial<
    Record<ReconcilerElementType, (props: ReconcilerProps) => View>
  >;
  propSetters: Partial<
    Record<
      ReconcilerElementType,
      Record<string, (view: View, propValue: unknown) => void>
    >
  >;
};

export function createNitroRenderer() {
  let currentUpdatePriority = DefaultEventPriority;

  const yogaNodeToViewMap = new Map<YGNodeRef, View>();
  const collectionViews = new Set<View>();
  const cellRoots = new Set<View>();

  function appendYogaChild(parent: View, child: View) {
    if (collectionViews.has(parent)) {
      cellRoots.add(child);
      return;
    }
    const parentNode = getViewYogaNode(parent);
    const childNode = getViewYogaNode(child);
    yoga.YGNodeRemoveChild(parentNode, childNode);
    const count = yoga.YGNodeGetChildCount(parentNode);
    yoga.YGNodeInsertChild(parentNode, childNode, count);
  }

  function insertYogaChild(parent: View, child: View, before: View) {
    if (collectionViews.has(parent)) {
      cellRoots.add(child);
      return;
    }
    const parentNode = getViewYogaNode(parent);
    const childNode = getViewYogaNode(child);
    const beforeNode = getViewYogaNode(before);
    yoga.YGNodeRemoveChild(parentNode, childNode);
    const count = yoga.YGNodeGetChildCount(parentNode);
    for (let index = 0; index < count; index++) {
      const node = yoga.YGNodeGetChild(parentNode, index);
      if (node === beforeNode) {
        yoga.YGNodeInsertChild(parentNode, childNode, index);
        return;
      }
    }
    throw new Error("The insertion sibling is missing from Yoga");
  }

  function removeYogaChild(parent: View, child: View) {
    if (collectionViews.has(parent)) {
      cellRoots.delete(child);
      return;
    }
    const parentNode = getViewYogaNode(parent);
    const childNode = getViewYogaNode(child);
    yoga.YGNodeRemoveChild(parentNode, childNode);
  }

  function layoutRoot(view: View) {
    const node = getViewYogaNode(view);
    const { width, height } = view.frame;
    yogaNodeToViewMap.set(node, view);
    yoga.YGNodeStyleSetWidth(node, width);
    yoga.YGNodeStyleSetHeight(node, height);
    const dirty = yoga.YGNodeIsDirty(node);
    if (dirty) {
      yoga.YGNodeCalculateLayout(node, width, height, yoga.YGDirectionLTR);
    }
    applyLayout(node, true);
  }

  const HostConfig: ReactNitroReconcilerHostConfig = {
    // As react is running on the UI thread, we can use mutation mode directly!
    supportsMutation: true,
    // If mutation is true, this has to be false
    supportsPersistence: false,
    // For now we just try to roll with react's own queueMicrotask implementation instead of building our own scheduler
    supportsMicrotasks: true,
    // This is a standalone renderer, not build on top of any other react renderer:
    isPrimaryRenderer: true,
    // TODO: false for now, but check if we can use this as a performance optimization, e.g. for first frame rendering after an app restart
    supportsHydration: false,

    createInstance(type, props) {
      const viewFactory = reconcilerViewRegistry.factories[type];
      if (viewFactory == null) {
        throw new Error(`No view registered for type: ${type}`);
      }
      const viewInstance = viewFactory(props);
      const yogaNode = getViewYogaNode(viewInstance);
      yogaNodeToViewMap.set(yogaNode, viewInstance);
      if (type === "CollectionView") { collectionViews.add(viewInstance); }

      updatePropsOnView(viewInstance, type, props);
      return viewInstance;
    },

    createTextInstance() {
      throw new Error(
        `This should never be reached as we use the performance optimized shouldSetTextContent. Have you passed string as a children to a non-text component?`,
      );
    },

    shouldSetTextContent(type) {
      if (type === "Text") {
        return true;
      }
      return false;
    },
    resetTextContent(_instance) {
      throw new Error(
        "This should never be reached, as text components stay as text in ReactNitro.",
      );
    },
    commitTextUpdate(textInstance, _oldText, newText) {
      textInstance.text = newText;
    },

    appendInitialChild(parent, child) {
      parent.appendChild(child);
      appendYogaChild(parent, child);
    },
    appendChild(parent, child) {
      parent.appendChild(child);
      appendYogaChild(parent, child);
    },
    appendChildToContainer(container, child) {
      container.rootView.appendChild(child);
      appendYogaChild(container.rootView, child);
    },
    insertBefore(parent, child, before) {
      parent.insertBefore(child, before);
      insertYogaChild(parent, child, before);
    },
    insertInContainerBefore(container, child, before) {
      container.rootView.insertBefore(child, before);
      insertYogaChild(container.rootView, child, before);
    },
    removeChild(parent, child) {
      parent.removeChild(child);
      removeYogaChild(parent, child);
    },
    removeChildFromContainer(container, child) {
      container.rootView.removeChild(child);
      removeYogaChild(container.rootView, child);
    },
    detachDeletedInstance(instance) {
      const node = getViewYogaNode(instance);
      yogaNodeToViewMap.delete(node);
      if (collectionViews.has(instance)) {
        const collection = instance as import('./specs/CollectionView.nitro').CollectionView;
        collection.onRenderCell = undefined;
      }
      collectionViews.delete(instance);
      cellRoots.delete(instance);
    },
    clearContainer(container) {
      container.clear();
      const node = getViewYogaNode(container.rootView);
      let count = yoga.YGNodeGetChildCount(node);
      while (count > 0) {
        const child = yoga.YGNodeGetChild(node, 0);
        yoga.YGNodeRemoveChild(node, child);
        count--;
      }
    },

    finalizeInitialChildren() {
      // Called when the render phase is finishing (next is committing it).
      // Returning false for now as at this point i don't see that there is any additional work we'd like to do.
      return false;
    },

    getRootHostContext() {
      return null; // not sure if we are going to use that anywhere
    },
    getChildHostContext(parentHostContext) {
      return parentHostContext; // returning parent means opting out
    },

    getPublicInstance(instance) {
      return instance;
    },

    prepareForCommit() {
      return null;
    },
    resetAfterCommit(container) {
      layoutRoot(container.rootView);
      for (const cell of cellRoots) { layoutRoot(cell); }
    },
    commitUpdate(instance, type, prevProps, nextProps) {
      updatePropsOnView(instance, type, nextProps, prevProps);
    },

    preparePortalMount() {
      // not used in ReactNitro yet
    },

    scheduleTimeout(fn, delay) {
      return setTimeout(fn, delay ?? 0);
    },
    cancelTimeout(id) {
      clearTimeout(id);
    },
    noTimeout: -1,

    //#region scheduling
    setCurrentUpdatePriority(priority) {
      currentUpdatePriority = priority;
    },
    getCurrentUpdatePriority() {
      return currentUpdatePriority;
    },
    resolveUpdatePriority() {
      return currentUpdatePriority;
    },
    scheduleMicrotask(fn) {
      return globalThis.queueMicrotask(fn);
    },
    shouldAttemptEagerTransition() {
      // whether React should try rendering the current event’s transition synchronously.
      // returning true would force always sync rendering, maybe interesting to consider (basically disabling interrupted rendering phase)
      return false;
    },
    // react's scheduler performance tracking
    trackSchedulerEvent() {},
    resolveEventTimeStamp() {
      return performance.now();
    },
    resolveEventType() {
      return null;
    },
    requestPostPaintCallback() {
      // used for scheduling tracing
    },
    //#endregion

    //#region suspension
    maySuspendCommit() {
      return false;
    },
    preloadInstance() {
      return false;
    },
    startSuspendingCommit() {},
    suspendInstance() {},
    waitForCommitToBeReady() {
      return null;
    },
    //#endregion

    //#region not sure what those methods are yet
    getInstanceFromNode() {
      throw new Error("TODO: called getInstanceFromNode");
    },
    beforeActiveInstanceBlur() {},
    afterActiveInstanceBlur() {},
    prepareScopeUpdate() {
      throw new Error("TODO: called prepareScopeUpdate");
    },
    getInstanceFromScope() {
      throw new Error("TODO: called getInstanceFromScope");
    },
    //#endregion

    //#region irrelevant for mobile
    resetFormInstance() {},
    NotPendingTransition: null,
    HostTransitionContext: {
      $$typeof: Symbol.for("react.context"),
      // @ts-expect-error Wrongly typed, null is fine here
      Provider: null,
      // @ts-expect-error Wrongly typed, null is fine here
      Consumer: null,
      _currentValue: null,
      _currentValue2: null,
      _threadCount: 0,
    },
    //#endregion
  };

  function applyLayout(node: YGNodeRef, isRoot = false): void {
    const hasNewLayout = yoga.YGNodeGetHasNewLayout(node);
    if (hasNewLayout === false) {
      return;
    }

    const x = yoga.YGNodeLayoutGetLeft(node);
    const y = yoga.YGNodeLayoutGetTop(node);
    const width = yoga.YGNodeLayoutGetWidth(node);
    const height = yoga.YGNodeLayoutGetHeight(node);

    const view = yogaNodeToViewMap.get(node);
    if (view == null) {
      throw new Error("View not found for yoga node");
    }
    if (isRoot === false) { view.frame = { x, y, width, height }; }
    yoga.YGNodeSetHasNewLayout(node, false);

    const childCount = yoga.YGNodeGetChildCount(node);
    for (let index = 0; index < childCount; index++) {
      const child = yoga.YGNodeGetChild(node, index);
      applyLayout(child);
    }
  }

  return createReconciler(HostConfig);
}

function updatePropsOnView(
  view: View,
  type: ReconcilerElementType,
  props: ReconcilerProps,
  previous: ReconcilerProps = {},
) {
  const setters = reconcilerViewRegistry.propSetters[type];
  for (const key in previous) {
    if (key in props) { continue; }
    const setter = setters?.[key];
    setter?.(view, undefined);
  }
  for (const key in props) {
    const value = props[key];
    if (value === previous[key]) { continue; }
    const setter = setters?.[key];
    setter?.(view, value);
  }
}
