import { NitroModules } from "nitro-modules";
import type { UIManager } from "./specs/UIManager.nitro";

export const uiManager = NitroModules.createHybridObject<UIManager>("UIManager");
