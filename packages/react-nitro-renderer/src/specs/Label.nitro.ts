import { getHybridObjectConstructor } from 'nitro-modules'
import type { View } from './View.nitro'

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'
export type EllipsizeMode = 'tail' | 'clip'

export interface Label extends View {
  text?: string
  color: number
  fontSize: number
  fontWeight: FontWeight
  lineHeight?: number
  numberOfLines: number
  ellipsizeMode: EllipsizeMode
}

export const HybridLabelConstructor = getHybridObjectConstructor<Label>("Label")
