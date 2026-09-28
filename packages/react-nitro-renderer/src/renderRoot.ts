import { createElement } from "react";
import { SafeAreaContext } from "./components/SafeArea";
import { renderer as ReactNitroRenderer } from "./renderer";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/shared";

export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
) {
  const reactRootView: ReactRoot = {
    rootView: rootViewController.view,
    clear() {
      rootViewController.removeAllChildren();
    }
  };
  const reactContainer = ReactNitroRenderer.createContainer(
    reactRootView,
    1, // tag
    null, //hydrationCallbacks
    false, //isStrictMode
    false, // concurrentUpdatesByDefaultOverride
    "surface-", // identifierPrefix,
    function onUncaughtError(error, info) {
      console.error("React Nitro Renderer Error:", error, info);
    },
    function onCaughtError(error, info) {
      console.error("React Nitro Renderer Caught Error:", error, info);
    },
    function onRecoverableError(error, info) {
      console.error("React Nitro Renderer Recoverable Error:", error, info);
    },
    function onDefaultTransitionIndicator() {
      console.warn(
        "onDefaultTransitionIndicator() called, no idea what it does",
      );
    },
  );

  let previousMetrics = "";
  function updateLayout() {
    const frame = reactRootView.rootView.frame;
    const insets = reactRootView.rootView.safeAreaInsets;
    const metrics = `${frame.width}:${frame.height}:${insets.top}:${insets.right}:${insets.bottom}:${insets.left}`;
    if (metrics === previousMetrics) { return; }
    previousMetrics = metrics;
    const content = createElement(SafeAreaContext, { value: insets }, reactElement);
    ReactNitroRenderer.updateContainer(content, reactContainer);
  }
  const subscription = rootViewController.addOnLayoutListener(updateLayout);
  updateLayout();
  return {
    unmount() {
      subscription.remove();
      ReactNitroRenderer.updateContainerSync(null, reactContainer, null, null);
      ReactNitroRenderer.flushSyncWork();
    },
  };
}
