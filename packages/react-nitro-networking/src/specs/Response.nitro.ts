import type { HybridObject } from 'nitro-modules'

export interface Response extends HybridObject<{ ios: 'swift' }> {
  arrayBuffer(): Promise<ArrayBuffer>
  json(): Promise<string>
  text(): Promise<string>
}
