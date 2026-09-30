import type { HybridObject } from 'nitro-modules'

/** Device-local credentials stored in the system Keychain. */
export interface SecureStorage extends HybridObject<{ ios: 'swift' }> {
  getString(key: string): string | undefined
  setString(key: string, value: string): void
  remove(key: string): void
}
