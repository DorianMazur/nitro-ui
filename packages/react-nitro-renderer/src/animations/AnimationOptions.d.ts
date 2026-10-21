import type { ViewValue } from './ViewValue'
import type { AnimationController } from './AnimationController'
import type { AnimationEasing } from './AnimationEasing'
import type { AnimationResult } from './AnimationResult'

/** Timing and completion callback for one call to {@linkcode ViewValue.animateTo}. */
export interface AnimationOptions {
  /**
   * Movement duration in milliseconds, excluding delay. Must be finite and nonnegative.
   * Zero applies the destination when the delay ends and finishes the run.
   */
  durationMs: number

  /**
   * Time in milliseconds before movement begins. Must be finite and nonnegative.
   * @default 0
   */
  delayMs?: number

  /**
   * How progress changes over the movement duration.
   * @default 'ease-in-out'
   */
  easing?: AnimationEasing

  /**
   * Called once when this run reaches its destination, is cancelled or replaced,
   * or its value is disposed. Receives the same result as {@linkcode AnimationController.finished}.
   * Check for `'finished'` to act only on arrival at the destination.
   *
   * Queued after the run ends, never invoked before animateTo returns, even for
   * a zero-duration run. Not called when input validation throws or the run fails;
   * animation failures reject {@linkcode AnimationController.finished} instead.
   */
  onFinished?: (result: AnimationResult) => void
}
