import type { HybridObject } from 'nitro-modules'

export interface DevErrors extends HybridObject<{ ios: 'swift' }> {
  show(message: string, title: string): void
  hide(): void
}
