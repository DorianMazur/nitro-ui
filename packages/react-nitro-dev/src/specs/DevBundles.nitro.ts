import type { HybridObject } from 'nitro-modules'

/** Saves app bundles so the app can start while the dev server is unreachable. */
export interface DevBundles extends HybridObject<{ ios: 'swift' }> {
  /** Saves a server's latest bundle, replacing its previous one. */
  save(serverURL: string, code: string): void
  /** Returns the saved bundle of a server. */
  read(serverURL: string): string
  /** Lists saved bundles and calls {@linkcode onOpen} with the one the user picks. */
  showLauncher(onOpen: (serverURL: string) => void): void
  /** Closes the saved bundle list. */
  hideLauncher(): void
}
