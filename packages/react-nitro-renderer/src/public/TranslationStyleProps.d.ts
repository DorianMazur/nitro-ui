import type { AnimatableProp } from '../animations/AnimatableProp'
import type { StyleProps } from './StyleProps'

/** Translation fields of {@linkcode StyleProps}, accepting fixed values or bindings. */
export interface TranslationStyleProps {
  /** Horizontal offset from the layout position, in logical units. Defaults to 0. */
  translateX?: AnimatableProp
  /** Vertical offset from the layout position, in logical units. Defaults to 0. */
  translateY?: AnimatableProp
  /** Depth offset from the layout position, in logical units. Defaults to 0. */
  translateZ?: AnimatableProp
}
