import type { ComponentType, RefAttributes } from 'react'
import type { TextProps as FixedTextProps } from '../components/Text'
import type { Label } from '../specs/Label.nitro'
import type { ViewProps } from './View'

/** Props for {@linkcode Text}, with the style bindings described by {@linkcode ViewProps}. */
export type TextProps = Omit<FixedTextProps, 'style'> & Pick<ViewProps, 'style'>

/** Renders text using {@linkcode TextProps}, including animated style bindings. */
export declare const Text: ComponentType<TextProps & RefAttributes<Label>>
