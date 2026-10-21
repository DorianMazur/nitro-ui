import type { AnimationEasing } from './AnimationEasing'

/**
 * Custom cubic Bezier control points for {@linkcode AnimationEasing}.
 * The curve starts at (0, 0) and ends at (1, 1).
 */
export interface CubicBezierEasing {
  /** First control point's horizontal coordinate. Must be finite and between 0 and 1. */
  x1: number
  /** First control point's vertical coordinate. Must be finite; overshoot is allowed. */
  y1: number
  /** Second control point's horizontal coordinate. Must be finite and between 0 and 1. */
  x2: number
  /** Second control point's vertical coordinate. Must be finite; overshoot is allowed. */
  y2: number
}
