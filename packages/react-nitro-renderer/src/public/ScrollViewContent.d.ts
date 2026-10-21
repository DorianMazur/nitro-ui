import type { ComponentType, RefAttributes } from 'react'
import type { ScrollViewContentProps as FixedScrollViewContentProps } from '../components/ScrollViewContent'
import type { ScrollViewContent as NativeScrollViewContent } from '../specs/ScrollViewContent.nitro'
import type { ViewProps } from './View'

/** Props for {@linkcode ScrollViewContent}, with the style bindings described by {@linkcode ViewProps}. */
export type ScrollViewContentProps = Omit<FixedScrollViewContentProps, 'style'> & Pick<ViewProps, 'style'>

/** Renders scrollable content using {@linkcode ScrollViewContentProps}. */
export declare const ScrollViewContent: ComponentType<
  ScrollViewContentProps & RefAttributes<NativeScrollViewContent>
>
