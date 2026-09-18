import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";

export const View = registerView("View", (props) => uiManager.createView());