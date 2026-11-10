import { Android, iOS, type HybridObject } from 'nitro-core'
import type { PrototypeRow, PrototypeRowValue } from './PrototypeRow.nitro'
import type { ListView } from './ListView.nitro'
import type { View } from './View.nitro'

export * from '#nitro/PrototypeDataSource'

/** @internal A targeted update used by the native-model experiment. */
export interface PrototypeRowUpdate {
  index: number
  value: PrototypeRowValue
}

/** @internal Experimental native storage with two projections and one attached list. */
@Android({ language: 'kotlin', implementation: { className: 'HybridPrototypeDataSource' } })
@iOS({ language: 'swift', implementation: { className: 'HybridPrototypeDataSource' } })
export declare class PrototypeDataSource extends HybridObject {
  public constructor()

  readonly count: number
  /** Number of row handles materialized by this source, including previous revisions. */
  readonly createdModels: number

  replaceData(values: PrototypeRowValue[]): void
  insertItem(index: number, value: PrototypeRowValue): void
  updateItem(index: number, value: PrototypeRowValue): void
  updateItems(updates: PrototypeRowUpdate[]): void
  removeItem(index: number): void
  moveItem(fromIndex: number, toIndex: number): void

  /** Returns a cached immutable native handle, also usable after removal. */
  getItem(index: number): PrototypeRow
  /** Returns an independent JavaScript snapshot without materializing a row handle. */
  readItem(index: number): PrototypeRowValue

  attachModels(
    view: ListView,
    renderer: (cellId: number, container: View, row: PrototypeRow, index: number) => void,
  ): void
  attachValues(
    view: ListView,
    renderer: (cellId: number, container: View, row: PrototypeRowValue, index: number) => void,
  ): void
  detach(): void
}
