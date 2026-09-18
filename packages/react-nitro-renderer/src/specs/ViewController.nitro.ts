import type { HybridObject } from 'nitro-modules'
import { View } from './View.nitro'

export interface ViewController extends HybridObject<{ ios: 'swift' }> {
  readonly view: View
}
