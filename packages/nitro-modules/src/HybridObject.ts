import type { HybridObjectConstructor } from './internal/HybridObjectTypes'

export type HybridObject = HybridObjectConstructor['prototype']
export { HybridObject } from './internal/HybridObjectRuntime.cjs'
