import type { HybridObject } from 'nitro-modules'

/** Synchronous, persistent string storage backed by MMKV. */
export interface KeyValueStore extends HybridObject<{ ios: 'swift' }> {
  getString(key: string): string | undefined
  setString(key: string, value: string): void
  remove(key: string): void
}
