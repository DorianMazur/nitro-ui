import type { AnimationController } from './AnimationController'
import type { AnimationOptions } from './AnimationOptions'
import type { createViewValue } from './createViewValue'
import type { useViewValue } from './useViewValue'

/**
 * A numeric binding that drives one or more view props without React rerenders.
 * Updates can apply immediately or animate the bound props toward a destination.
 * Create one with {@linkcode createViewValue} or {@linkcode useViewValue}.
 * Bind the object to a supported prop rather than passing a snapshot from
 * {@linkcode ViewValue.getValue}.
 */
export interface ViewValue {
  /**
   * The last requested destination, including while an animation is delayed or paused.
   * Reading this property does not subscribe React to updates.
   */
  readonly targetValue: number

  /**
   * Samples the current value, including the intermediate value during an animation.
   * This is a snapshot; reading it does not establish a prop binding or subscription.
   * @throws Error if this value has been disposed.
   */
  getValue(): number

  /**
   * Cancels the current animation and applies a value immediately to all bindings.
   * The cancelled controller's {@linkcode AnimationController.finished} resolves
   * to `'cancelled'`.
   * @throws RangeError if the value is not finite. Invalid input leaves the current animation unchanged.
   * @throws Error if this value has been disposed.
   */
  set(value: number): void

  /**
   * Animates bound props toward a destination and immediately returns
   * its playback controller. Any delay in {@linkcode AnimationOptions.delayMs}
   * starts now; no separate start call is needed.
   *
   * Replaces the current animation, whose controller resolves to `'cancelled'`.
   * Only one animation owns this value at a time. The returned controller controls
   * this run and cannot affect a later replacement.
   *
   * @throws RangeError if the destination or timing options are invalid.
   * Invalid input leaves the current value and animation unchanged.
   * @throws Error if this value has been disposed.
   * @see {@linkcode AnimationController}
   */
  animateTo(value: number, options: AnimationOptions): AnimationController

  /**
   * Cancels the current animation and releases this value's bindings.
   * Bound props retain their current visible values. Calling this again is safe.
   * Subsequent calls other than dispose throw an Error.
   *
   * Call this for values owned through {@linkcode createViewValue}.
   * Values owned through {@linkcode useViewValue} are disposed by the hook.
   */
  dispose(): void
}
