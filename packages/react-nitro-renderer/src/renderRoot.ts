import { ReactNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/shared";

declare global {
  const __DEV__: boolean;
}

export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
) {
  if (__DEV__ === true && globalThis.__nitroDev != null) {
    const dev = globalThis.__nitroDev;
    const listener = rootViewController.addOnKeyPressedListener("r", ["command"], dev.reload);
    dev.cleanup.add(() => listener.remove());
  }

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
      if (__DEV__ === true) globalThis.__nitroDev?.onRenderFinished();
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

  ReactNitroRenderer.updateContainer(reactElement, reactContainer, null, () => {
    // Bundle evaluation finishes before React commits the first native views.
    if (__DEV__ === true) globalThis.__nitroDev?.onRenderFinished();
  });
}
