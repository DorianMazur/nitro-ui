import type { JSX } from 'react'
import type { ScrollViewProps as FixedScrollViewProps } from '../components/ScrollView'
import type { ViewProps } from './View'

/** Props for {@linkcode ScrollView}, with the style bindings described by {@linkcode ViewProps}. */
export type ScrollViewProps = Omit<FixedScrollViewProps, 'style'> & Pick<ViewProps, 'style'>

/** Renders a scrolling container using {@linkcode ScrollViewProps}. */
export declare function ScrollView(props: ScrollViewProps): JSX.Element
