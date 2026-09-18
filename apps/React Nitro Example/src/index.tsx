import "react-nitro-runtime";
import {
  Application,
  renderRoot,
} from "react-nitro-renderer";
import { App } from "./App";
import { verifyHermesFFI } from "./hermesFFI";
import { benchmarkHermesFFI } from "./benchmarkHermesFFI";

verifyHermesFFI();
const benchmark = benchmarkHermesFFI();
globalThis.hermesFFIBenchmark = benchmark;

Application.registerRoot((scene) => {
  const viewController = Application.createViewController();

  viewController.view.setBackgroundColor(0xffffffff);

  renderRoot(<App benchmark={benchmark} />, viewController);

  return Application.createWindow(scene, viewController);
});
