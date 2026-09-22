import type { HybridObject } from 'nitro-modules'

/** A runtime restart or an in-place HMR update. */
export type ReloadMode = 'reload' | 'refresh'

/** Covers the app while its bundle loads or an HMR update runs. */
export interface DevLoadingView extends HybridObject<{ ios: 'swift' }> {
  /** Shows the indicator until {@linkcode hide} is called. */
  show(mode: ReloadMode): void
  /** Animates the indicator away. */
  hide(): void
}
