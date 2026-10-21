import type { ViewValue } from './ViewValue'
import type { AnimationOptions } from './AnimationOptions'
import type { AnimationResult } from './AnimationResult'
import type { AnimationState } from './AnimationState'

/**
 * Controls the already-started run returned by {@linkcode ViewValue.animateTo}.
 * Keep this handle to pause, resume, or cancel that run. It cannot restart a
 * completed run or control an animation that later replaces it.
 * No disposal is needed after completion; use {@linkcode AnimationController.cancel}
 * when an active run is no longer needed.
 */
export interface AnimationController {
  /** A snapshot of this run's lifecycle. Reading it does not subscribe React. */
  readonly state: AnimationState

  /**
   * Resolves once to `'finished'` on arrival or `'cancelled'` on cancellation,
   * replacement, or disposal of the value. Cancellation does not reject.
   * Rejects with an Error if the animation fails, setting state to `'failed'`.
   * Use {@linkcode AnimationOptions.onFinished} for a completion callback.
   */
  readonly finished: Promise<AnimationResult>

  /**
   * Pauses movement or the remaining start delay.
   * Does nothing if already paused, finished, cancelled, or failed.
   */
  pause(): void

  /**
   * Resumes a paused run, preserving its remaining delay and duration.
   * Does nothing unless this run is paused.
   */
  resume(): void

  /**
   * Cancels this run, leaving the value at its current position.
   * Does nothing if already finished, cancelled, or failed, including after replacement.
   * {@linkcode AnimationController.finished} resolves to `'cancelled'`.
   */
  cancel(): void
}
