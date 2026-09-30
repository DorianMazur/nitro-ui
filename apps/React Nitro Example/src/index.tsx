import "react-nitro-runtime";
import {
  Application,
  renderRoot,
} from "react-nitro-renderer";
import { App } from "./App";

Application.registerRoot((scene) => {
  const viewController = Application.createViewController();

  viewController.addOnKeyPressedListener('g', ['command'], () => {
    console.log('CMD + G pressed!')
  })
  viewController.view.setBackgroundColor(0x111214ff);

  const window = Application.createWindow(scene, viewController);
  window.showLaunchScreen("LaunchScreen");
  const onReady = () => { window.hideLaunchScreen(); };
  renderRoot(<App onReady={onReady} />, viewController);

  return window;
});
