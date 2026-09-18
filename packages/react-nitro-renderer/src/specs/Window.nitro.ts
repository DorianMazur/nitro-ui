import type { HybridObject } from 'nitro-modules'
import type { Screen } from './Screen.nitro'

export interface Window extends HybridObject<{ ios: 'swift' }> {
  readonly screen: Screen
  makeKeyAndVisible(): void
}
