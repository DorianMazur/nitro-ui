import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";

export const Text = registerView("Text", (props) => uiManager.createLabel())