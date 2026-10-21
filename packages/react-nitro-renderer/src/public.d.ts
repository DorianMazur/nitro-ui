/**
 * @packageDocumentation
 * Animation declarations describe a proposed API. View value factories,
 * hooks, controllers, and prop bindings have no runtime implementation yet.
 */
export * from './index'

export type { AnimatableProp } from './animations/AnimatableProp'
export type { ViewValue } from './animations/ViewValue'
export type { AnimationController } from './animations/AnimationController'
export type { AnimationEasing } from './animations/AnimationEasing'
export type { AnimationOptions } from './animations/AnimationOptions'
export type { AnimationResult } from './animations/AnimationResult'
export type { AnimationState } from './animations/AnimationState'
export type { CubicBezierEasing } from './animations/CubicBezierEasing'
export { createViewValue } from './animations/createViewValue'
export { useViewValue } from './animations/useViewValue'

export type { StyleProps } from './public/StyleProps'
export type { TranslationStyleProps } from './public/TranslationStyleProps'
export { View, type ViewProps } from './public/View'
export { Text, type TextProps } from './public/Text'
export { ScrollView, type ScrollViewProps } from './public/ScrollView'
export { ScrollViewContent, type ScrollViewContentProps } from './public/ScrollViewContent'
