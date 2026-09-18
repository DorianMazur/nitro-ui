import createReconciler from "react-reconciler";
import { NitroModules, type HybridObject } from "nitro-modules";

import type {
  ReactNitroReconcilerHostConfig,
  ReconcilerProps,
} from "./types/shared";
import { DefaultEventPriority } from 'react-reconciler/constants'
import { View } from "./specs/View.nitro";

const viewRegistry: Record<
  string,
  (props: ReconcilerProps) => View
> = {};
export const registerView = (type: string, factory: (props: ReconcilerProps) => View) => {
  viewRegistry[type] = factory;
};

let currentUpdatePriority = DefaultEventPriority;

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

  createInstance(type, props, rootContainer, hostContext, internalHandle) {
    const viewFactory = viewRegistry[type];
    if (viewFactory == null) {
      throw new Error(`No view registered for type: ${type}`);
    }
    const viewInstance = viewFactory(props);
    console.log("created a new instance of ", type);
    return viewInstance;
  },

  createTextInstance(text, rootContainer, hostContext, internalHandle) {
    throw new Error(
      `This should never be reached as we use the performance optimized shouldSetTextContent. Have you passed string as a children to a non-text component?`,
    );
  },

  shouldSetTextContent(type, props) {
    if (type === "text") {
      return true;
    }
    return false;
  },
  resetTextContent(_instance) {
    throw new Error("This should never be reached, as text components stay as text in ReactNitro.")
  },
  commitTextUpdate(textInstance, oldText, newText) {
    textInstance.text = newText;
  },

  appendInitialChild(parentInstance, child) {
    parentInstance.appendChild(child);
  },

  appendChild(parentInstance, child) {
    parentInstance.appendChild(child);
  },

  appendChildToContainer(container, child) {
    container.rootView.appendChild(child);
  },

  insertBefore(parentInstance, child, beforeChild) {
    parentInstance.insertBefore(child, beforeChild);
  },

  insertInContainerBefore(container, child, beforeChild) {
    container.rootView.insertBefore(child, beforeChild);
  },

  removeChild(parentInstance, child) {
    parentInstance.removeChild(child);
  },

  removeChildFromContainer(container, child) {
    container.rootView.removeChild(child);
  },

  detachDeletedInstance(instance) {
    // TODO: eagerly "gc", figure out if this is a good idea performance wise
    instance.dispose();
  },

  clearContainer(container) {
    throw new Error("clearContainer is not implemented yet.");
  },

  finalizeInitialChildren(instance, type, props, rootContainer, hostContext) {
    // Called when the render phase is finishing (next is committing it).
    // Returning false for now as at this point i don't see that there is any additional work we'd like to do.
    return false;
  },

  getRootHostContext(rootContainer) {
    return null; // not sure if we are going to use that anywhere
  },
  getChildHostContext(parentHostContext, type, rootContainer) {
    return parentHostContext; // returning parent means opting out
  },

  getPublicInstance(instance) {
    return instance;
  },

  prepareForCommit(containerInfo) {
    return null;
  },
  resetAfterCommit(containerInfo) {
    // called right after React has performed the tree mutations, but before layout effects
    // TODO: is this "react has done its commit phase"? and we should flush rendering?
  },
  commitUpdate(instance, type, prevProps, nextProps, internalHandle) {
    for (const [key, value] of Object.entries(nextProps)) {
      // TODO: fix this, eventually look into generating JS setters for each component
      // @ts-expect-error
      instance[key] = value;
    }
  },

  preparePortalMount(containerInfo) {
    // not used in ReactNitro yet
  },

  scheduleTimeout(fn, delay) {
    return setTimeout(fn, delay);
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
    // @ts-expect-error TODO: can we expose this properly?
    return HermesInternal.enqueueJob(fn);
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
  requestPostPaintCallback(callback) {
    // used for scheduling tracing
  },
  //#endregion

  //#region suspension
  maySuspendCommit(type, props) {
    return false;
  },
  preloadInstance(type, props) {
    return false;
  },
  startSuspendingCommit() {},
  suspendInstance() {},
  waitForCommitToBeReady() {
    return null
  },
  //#endregion

  //#region not sure what those methods are yet
  getInstanceFromNode(node) {
    throw new Error("TODO: called getInstanceFromNode")
  },
  beforeActiveInstanceBlur() {},
  afterActiveInstanceBlur() {},
  prepareScopeUpdate(scopeInstance, instance) {
    throw new Error("TODO: called prepareScopeUpdate");
  },
  getInstanceFromScope(scopeInstance) {
    throw new Error("TODO: called getInstanceFromScope");
  },
  //#endregion

  //#region irrelevant for mobile
  resetFormInstance(form) {},
  NotPendingTransition: null,
  // @ts-expect-error
  HostTransitionContext: null,
  //#endregion
};

export const ReactNitroRenderer = createReconciler(HostConfig);
