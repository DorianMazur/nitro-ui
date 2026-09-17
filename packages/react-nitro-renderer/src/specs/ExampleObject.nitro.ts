import type { HybridObject } from 'nitro-modules'

export interface ExampleObject extends HybridObject<{ ios: 'swift' }> {
  getDeviceName(): string
}
