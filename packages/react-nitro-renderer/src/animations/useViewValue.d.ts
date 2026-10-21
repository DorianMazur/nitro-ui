import type { ViewValue } from './ViewValue'
import type { createViewValue } from './createViewValue'

/**
 * Owns a {@linkcode ViewValue} for the mounted component's lifetime.
 * Returns the same object across rerenders; initialValue is used only on creation.
 * Updating the value does not rerender React. Pass the object itself to supported
 * props to bind them. Unmounting cancels its animation and disposes the value.
 * Do not dispose a hook-owned value manually or update it during rendering.
 * For caller-owned values outside React, use {@linkcode createViewValue}.
 *
 * @throws RangeError if initialValue is not finite on creation.
 * @example
 * ```tsx
 * import { useEffect } from 'react'
 * import { useViewValue, View } from 'react-nitro-renderer'
 *
 * function Piece({ expanded }: { expanded: boolean }) {
 *   const x = useViewValue(0)
 *   const radius = useViewValue(0)
 *
 *   useEffect(() => {
 *     const destination = expanded ? 100 : 0
 *     const move = x.animateTo(destination, {
 *       durationMs: 200,
 *       easing: 'ease-in-out',
 *     })
 *     const rounding = radius.animateTo(expanded ? 24 : 0, {
 *       durationMs: 400,
 *       delayMs: 80,
 *       easing: 'ease-out',
 *     })
 *     return () => {
 *       move.cancel()
 *       rounding.cancel()
 *     }
 *   }, [expanded, x, radius])
 *
 *   return <View style={{ translateX: x, cornerRadius: radius }} />
 * }
 * ```
 */
export declare function useViewValue(initialValue: number): ViewValue
