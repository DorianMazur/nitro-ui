import { getHybridObjectConstructor, NitroModules } from "nitro-modules";
import { UIManager } from "./specs/UIManager.nitro";

export const uiManager = NitroModules.createHybridObject<UIManager>("UIManager");