import type { AnimationOptions } from './AnimationOptions'
import type { CubicBezierEasing } from './CubicBezierEasing'

/**
 * A timing curve accepted by {@linkcode AnimationOptions.easing}.
 * Named curves use the same control points across platforms:
 * ease-in (0.42, 0, 1, 1), ease-out (0, 0, 0.58, 1), and
 * ease-in-out (0.42, 0, 0.58, 1). Linear advances at a constant rate.
 * Use {@linkcode CubicBezierEasing} for custom control points.
 */
export type AnimationEasing =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | CubicBezierEasing
