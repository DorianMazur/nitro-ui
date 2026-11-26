import { useCallback, useLayoutEffect, useRef } from 'react'
import { TapGestureRecognizer } from '../specs/Gestures/TapGestureRecognizer.nitro'

/**
 * Creates a tap gesture for each attached view. A callback change takes effect
 * after the React commit and preserves a touch that is already in progress.
 * Omit the callback to detach the gesture.
 */
export function useTapGesture(onTap?: (recognizer: TapGestureRecognizer) => void) {
  const committed = useRef(onTap)
  useLayoutEffect(() => {
    committed.current = onTap
    return () => { committed.current = undefined }
  }, [onTap])

  const createGesture = useCallback(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = recognizer => committed.current?.(recognizer)
    return [tap]
  }, [])
  return onTap === undefined ? undefined : createGesture
}
