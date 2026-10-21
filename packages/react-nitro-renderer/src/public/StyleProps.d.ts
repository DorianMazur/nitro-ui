import type { AnimatableProp } from '../animations/AnimatableProp'
import type { StyleProps as FixedStyleProps } from '../components/View'
import type { TranslationStyleProps } from './TranslationStyleProps'
import type { ViewProps } from './View'

/**
 * Visual properties accepted by {@linkcode ViewProps.style}.
 * Translation and cornerRadius accept animated bindings. Other fields keep their
 * existing fixed-value contracts.
 */
export type StyleProps = Omit<
  FixedStyleProps,
  keyof TranslationStyleProps | 'cornerRadius'
> & TranslationStyleProps & {
  /** Corner radius in logical units, supplied as a fixed value or binding. Defaults to 0. */
  cornerRadius?: AnimatableProp
}
