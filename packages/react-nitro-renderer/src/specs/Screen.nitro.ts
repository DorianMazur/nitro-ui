import type { HybridObject } from 'nitro-modules'
import type { Size } from './Size'

export interface Screen extends HybridObject<{ ios: 'swift' }> {
  readonly size: Size
  readonly displayScale: number
  readonly brightness: number
}
