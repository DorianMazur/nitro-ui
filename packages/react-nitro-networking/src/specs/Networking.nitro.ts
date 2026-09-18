import type { HybridObject } from 'nitro-modules'

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
export interface Networking extends HybridObject<{ ios: 'swift' }> {
  /** Placeholder for fetching a resource. Currently does nothing. */
  fetch(): void
}
