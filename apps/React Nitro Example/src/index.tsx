import 'react-nitro-runtime'
import {
  View,
  Application,
  ReactNitroRenderer,
  type ReactRoot,
} from "react-nitro-renderer";

Application.registerRoot((scene) => {
  console.log(`Scene created!`, scene);

  const viewController = Application.createViewController();
  const reactRootView: ReactRoot = {
    rootView: viewController.view,
  };

  viewController.view.setBackgroundColor(0xffffffff)
  const time = performance.now();

  console.log("step 0");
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

  ReactNitroRenderer.updateContainer(
    <View frame={{ x: 50, y: 100, width: 100, height: 100 }} backgroundColor={0xff0000ff}></View>,
    reactContainer,
  );

  return Application.createWindow(scene, viewController);
});
