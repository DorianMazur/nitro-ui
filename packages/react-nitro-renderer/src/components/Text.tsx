import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { Label } from "../specs/Label.nitro";

export const Text = registerView<
  Label & {
    children?: string;
  }
>("Text", (props) => uiManager.createLabel());
