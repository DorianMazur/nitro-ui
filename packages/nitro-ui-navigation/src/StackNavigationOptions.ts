import type { createStackNavigator } from './createStackNavigator'
import type { SharedElement } from './SharedElement'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'

/** Screen options accepted by {@link createStackNavigator}. */
export interface StackNavigationOptions {
  /** Whether to show this screen’s native navigation bar. Defaults to true. */
  headerShown?: boolean
  /** Handles Android system Back while this screen is focused, including the first screen in a stack. */
  onAndroidBackPress?: () => void
  /** Interpolates the predictive back transition for a screen on Android 14+. */
  androidBackTransition?: AndroidBackTransition
  /** The native navigation bar title. Defaults to the route name. */
  title?: string
  /** The ID of the {@link SharedElement} on both screens for the transition into and out of this screen. Available on iOS 18+ and Android. */
  sharedElementId?: string
}
