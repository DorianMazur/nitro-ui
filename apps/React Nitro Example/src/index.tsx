import "react-nitro-runtime";
import {
  Application,
  renderRoot,
} from "react-nitro-renderer";
import { App } from "./App";

Application.registerRoot((scene) => {
  const viewController = Application.createViewController();

  viewController.view.setBackgroundColor(0xffffffff);

  renderRoot(<App />, viewController);

  return Application.createWindow(scene, viewController);
});
