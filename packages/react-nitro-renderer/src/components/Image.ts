import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { ImageSource } from "../specs/Image.nitro";
import type { ViewProps } from "./View";
import "./View";

export type ImageProps = Omit<ViewProps, "children"> & {
  source: { uri: string } | { assetName: string } | { systemName: string };
  resizeMode?: "cover" | "contain";
  tintColor?: number;
};
export type { ImageSource };

export const Image = registerView("Image", () => uiManager.createImage(), {
  source(view, value) { view.source = value; },
  resizeMode(view, value) { view.resizeMode = value ?? "cover"; },
  tintColor(view, value) { view.tintColor = value; },
}, "View");
