import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { Point } from "../specs/LinearGradient.nitro";
import "./View";

export type LinearGradientProps = ViewProps & {
  colors: number[];
  locations?: number[];
  start?: Point;
  end?: Point;
};

export const LinearGradient = registerView("LinearGradient", () => uiManager.createLinearGradient(), {
  colors(view, value) { view.colors = value; },
  locations(view, value) { view.locations = value; },
  start(view, value) { view.start = value ?? { x: 0.5, y: 0 }; },
  end(view, value) { view.end = value ?? { x: 0.5, y: 1 }; },
}, "View");
