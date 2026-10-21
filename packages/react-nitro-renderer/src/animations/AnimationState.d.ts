import type { AnimationController } from './AnimationController'

/**
 * The lifecycle reported by {@linkcode AnimationController.state}.
 * A new run is delayed or running, can be paused, and ends as finished,
 * cancelled, or failed.
 */
export type AnimationState =
  | 'delayed'
  | 'running'
  | 'paused'
  | 'finished'
  | 'cancelled'
  | 'failed'
