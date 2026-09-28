import type { HybridObject } from "nitro-modules";
import type { View } from './View.nitro'
import type { Label } from './Label.nitro'

import type { Image } from './Image.nitro'
import type { LinearGradient } from './LinearGradient.nitro'
import type { MaskedView } from './MaskedView.nitro'

import type { CollectionView } from './CollectionView.nitro'

export interface UIManager extends HybridObject<{ ios: "swift"}> {
    createView(): View
    createLabel(): Label
    createImage(): Image
    createLinearGradient(): LinearGradient
    createMaskedView(): MaskedView
    createCollectionView(): CollectionView
}
