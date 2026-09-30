import type { HybridObject } from 'nitro-modules'
import type { KeyValueStore } from './KeyValueStore.nitro'

export interface Storage extends HybridObject<{ ios: 'swift' }> {
  /** Opens an isolated namespace. Its name is hashed before being used on disk. */
  open(id: string): KeyValueStore
}
