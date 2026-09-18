import "./installGlobals";
import { ReactNitroRenderer, registerView } from "react-nitro-renderer";
import { NitroModulesProxy } from "./NitroModulesProxy";

const hybridExample = NitroModulesProxy.createHybridObject("ExampleObject");
const deviceName = hybridExample.getDeviceName();
const time = performance.now();

console.log("step 0")
const RootViewContainer = NitroModulesProxy.createHybridObject("RootElement");
console.log("step 1")
const reactContainer = ReactNitroRenderer.createContainer(
  RootViewContainer,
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
    console.warn("onDefaultTransitionIndicator() called, no idea what it does");
  },
);

console.log("step 1")
registerView("View", () => NitroModulesProxy.createHybridObject("HostComponent"));
const View = "View"
const lane = ReactNitroRenderer.updateContainer(<View></View>, reactContainer);
console.log("updateContainer() = ", lane)

export default `Phone Name: ${deviceName} (at ${time})`;
