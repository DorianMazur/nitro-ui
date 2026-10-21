import type { AnimationController } from './AnimationController'

/**
 * The normal outcome of {@linkcode AnimationController.finished}.
 * Failures reject that promise with an Error instead of producing a result.
 */
export type AnimationResult = 'finished' | 'cancelled'
