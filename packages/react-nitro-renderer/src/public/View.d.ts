import type { ComponentType, RefAttributes } from 'react'
import type { ViewProps as FixedViewProps } from '../components/View'
import type { View as NativeView } from '../specs/View.nitro'
import type { StyleProps } from './StyleProps'

/** Props for {@linkcode View}, including fixed and animated style values. */
export type ViewProps = Omit<FixedViewProps, 'style'> & {
  /** Visual properties and animated bindings. See {@linkcode StyleProps}. */
  style?: StyleProps
}

/**
 * Renders a view using {@linkcode ViewProps}.
 * Animated style bindings attach on commit and detach when replaced or unmounted.
 * Unrelated rerenders preserve active bindings and do not restart animations.
 */
export declare const View: ComponentType<ViewProps & RefAttributes<NativeView>>
