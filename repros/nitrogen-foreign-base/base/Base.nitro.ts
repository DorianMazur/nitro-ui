import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Base'

@iOS({
  language: 'swift',
  allowMultipleImplementations: true,
  allowInheritance: true,
  implementation: { className: 'HybridBase' },
})
export declare class Base extends HybridObject {
  public constructor()
}
