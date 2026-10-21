import type { ViewValue } from './ViewValue'

/**
 * A fixed number or a binding to a {@linkcode ViewValue}.
 * Pass the value object itself to a supported style prop to establish a binding.
 */
export type AnimatableProp = number | ViewValue
