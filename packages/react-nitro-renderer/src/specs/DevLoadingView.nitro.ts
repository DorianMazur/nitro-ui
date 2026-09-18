import type { HybridObject } from 'nitro-modules'

export interface DevLoadingView extends HybridObject<{ ios: 'swift' }> {
  show(message: string): void
  hide(): void
}
