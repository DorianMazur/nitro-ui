import type { HybridObject } from 'nitro-modules'

export type ReloadMode = 'reload' | 'refresh'

export interface DevLoadingView extends HybridObject<{ ios: 'swift' }> {
  show(mode: ReloadMode): void
  hide(): void
}
