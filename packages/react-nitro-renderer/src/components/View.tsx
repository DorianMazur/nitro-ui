import type { PropsWithChildren } from "react";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type {View as TView} from "../specs/View.nitro"

export const View = registerView<PropsWithChildren<TView>>("View", () => uiManager.createView());
