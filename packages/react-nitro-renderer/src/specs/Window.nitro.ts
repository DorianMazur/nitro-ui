import type { HybridObject } from 'nitro-modules'
import type { Screen } from './Screen.nitro'

export interface Window extends HybridObject<{ ios: 'swift' }> {
  readonly screen: Screen
  makeKeyAndVisible(): void
  /** Covers the window with a launch storyboard until content is ready. */
  showLaunchScreen(storyboardName: string): void
  /** Fades out the launch overlay over 100 ms. Repeated calls are safe. */
  hideLaunchScreen(): void
}
