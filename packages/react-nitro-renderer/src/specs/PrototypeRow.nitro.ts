import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/PrototypeRow'

/** @internal A typed value projection used by the native-model experiment. */
export interface PrototypeRowValue {
  id: string
  title: string
  subtitle: string
  score: number
}

/** @internal An immutable native row retained independently of its data source. */
@Android({ language: 'kotlin', implementation: { className: 'HybridPrototypeRow' } })
@iOS({ language: 'swift', implementation: { className: 'HybridPrototypeRow' } })
export declare class PrototypeRow extends HybridObject {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly score: number

  /** Copies all fields into an ordinary JavaScript value. */
  read(): PrototypeRowValue
}
