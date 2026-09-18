import { HybridObject } from "nitro-modules";
import { View } from './View.nitro'
import { Label } from './Label.nitro'

export interface UIManager extends HybridObject<{ ios: "swift"}> {
    createView(): View
    createLabel(): Label
}