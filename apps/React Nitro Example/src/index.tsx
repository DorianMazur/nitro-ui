import "./installGlobals";
import {
  ReactNitroRenderer,
  type ReactRoot,
  registerView,
  UIManager,
} from "react-nitro-renderer";
import { NitroModulesProxy } from "./NitroModulesProxy";
import { Application } from "./Application";

const uiManager: UIManager = NitroModulesProxy.createHybridObject("UIManager");

Application.registerRoot((scene) => {
  console.log(`Scene created!`, scene);

  // hm this is what the root view should do for us …
  const viewController = Application.createViewController();
  const reactRootView: ReactRoot = {
    rootView: viewController.view,
  };
  // const label = Application.createLabel()
  // label.text = "Hello from JS!"
  // label.frame = { x: 50, y: 100, width: 200, height: 30 }
  // viewController.view.setBackgroundColor(0xffffffff)
  // viewController.view.addSubView(label)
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

  console.log("step 1");
  registerView("View", uiManager.createView);
  const View = "View";
  const lane = ReactNitroRenderer.updateContainer(
    <View frame={{ x: 0, y: 0, width: 100, height: 100 }} backgroundColor={0xffffffff}></View>,
    reactContainer,
  );
  console.log("updateContainer() = ", lane);
  return Application.createWindow(scene, viewController);
});
