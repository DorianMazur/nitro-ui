import type { ViewValue } from './ViewValue'
import type { AnimationResult } from './AnimationResult'
import type { useViewValue } from './useViewValue'

/**
 * Creates a {@linkcode ViewValue} for use outside React hooks.
 * The value can be updated before any view binds to it. A new binding
 * starts at the current value and follows the remainder of any active run.
 * The caller owns its lifetime and must call {@linkcode ViewValue.dispose}
 * when it is no longer needed. Inside components, prefer {@linkcode useViewValue}.
 *
 * @throws RangeError if initialValue is not finite.
 * @example
 * ```typescript
 * import { createViewValue, type AnimationResult } from 'react-nitro-renderer'
 *
 * async function moveOnce(durationMs: number): Promise<AnimationResult> {
 *   const x = createViewValue(0)
 *   try {
 *     const animation = x.animateTo(100, { durationMs: durationMs })
 *     return await animation.finished
 *   } finally {
 *     // Runs on completion, cancellation, invalid input, or animation failure.
 *     x.dispose()
 *   }
 * }
 * ```
 * @see {@linkcode AnimationResult}
 */
export declare function createViewValue(initialValue: number): ViewValue
