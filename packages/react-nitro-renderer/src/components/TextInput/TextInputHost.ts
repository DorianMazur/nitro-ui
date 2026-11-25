import { registerBuiltInView } from '../../ViewRegistry'
import { viewPropsSetters } from '../../ViewPropSetters'
import type { ViewProps } from '../View'
import type { ColorValue } from '../../ColorValue'

/** Construction and view props for the internal TextInput host. */
export type TextInputHostProps = Omit<ViewProps<ColorValue>, 'children'> & {
  /** The backing view choice, applied at construction. */
  multiline: boolean
  /** The initial text, applied at construction. */
  initialText: string
  /** The text displayed while empty. */
  placeholder?: string
}

/** Internal host for the React TextInput component. */
export const TextInputHost = registerBuiltInView('TextInput', {
  ...viewPropsSetters,
  placeholder(input, value) {
    input.placeholder = value
  },
})
