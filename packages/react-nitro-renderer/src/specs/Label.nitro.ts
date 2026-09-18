import { getHybridObjectConstructor } from 'nitro-modules'
import { View } from './View.nitro'

export interface Label extends View {
  text?: string
}

export const HybridLabelConstructor = getHybridObjectConstructor<Label>("Label")
