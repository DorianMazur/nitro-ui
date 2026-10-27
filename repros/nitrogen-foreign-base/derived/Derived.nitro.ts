import { iOS } from 'nitro-core'
import type { Base } from '../base/Base.nitro'

export * from '#nitro/Derived'

@iOS({ language: 'swift', implementation: { className: 'HybridDerived' } })
export declare class Derived extends Base {
  public constructor()
}
