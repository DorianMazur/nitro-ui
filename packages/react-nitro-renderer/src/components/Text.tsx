import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { Label } from "../specs/Label.nitro";
import "./View";

export type TextProps = Omit<ViewProps, "children"> & Partial<Pick<
  Label, "text" | "color" | "fontSize" | "fontWeight" | "lineHeight" | "numberOfLines" | "ellipsizeMode"
>> & { children?: string };

export const Text = registerView("Text", () => uiManager.createLabel(), {
  text(view, value) { view.text = value; },
  children(view, value) { view.text = value; },
  color(view, value) { view.color = value ?? 0x000000ff; },
  fontSize(view, value) { view.fontSize = value ?? 17; },
  fontWeight(view, value) { view.fontWeight = value ?? "regular"; },
  lineHeight(view, value) { view.lineHeight = value; },
  numberOfLines(view, value) { view.numberOfLines = value ?? 0; },
  ellipsizeMode(view, value) { view.ellipsizeMode = value ?? "tail"; },
}, "View");
