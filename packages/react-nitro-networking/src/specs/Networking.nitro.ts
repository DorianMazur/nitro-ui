import type { HybridObject } from 'nitro-modules'
import type { Response } from './Response.nitro'

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
export interface Networking extends HybridObject<{ ios: 'swift' }> {
  fetch(url: string): Promise<Response>
}
