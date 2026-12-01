import { AndroidBackSwipeEdge, type AndroidBackTransition } from './specs/AndroidBackTransition'

/** Shrinks the outgoing screen within the stack, with the previous screen dimmed underneath. */
export const defaultBackTransition: AndroidBackTransition = ({ progress, completion, swipeEdge, touchOffsetY, width, height }) => {
  const eased = 1 - (1 - progress) ** 2
  const direction = swipeEdge === AndroidBackSwipeEdge.Left ? 1 : -1
  const marginX = width * 0.08
  const marginY = height * 0.08 * eased
  return {
    outgoing: {
      scale: 1 - 0.16 * eased,
      translationX: direction * Math.max(0, marginX - 8) * eased,
      translationY: Math.max(-marginY, Math.min(marginY, touchOffsetY * 0.28)),
      opacity: 1 - completion,
      cornerRadius: 24 * eased,
    },
    incoming: { opacity: 1 - 0.7 * eased * (1 - completion) },
  }
}

/** Moves a rounded screen surface aside to reveal the previous screen as the user swipes. */
export const zoomBackTransition: AndroidBackTransition = ({ progress, completion, swipeEdge, touchOffsetY, width, height }) => {
  const eased = 1 - (1 - progress) ** 2
  const direction = swipeEdge === AndroidBackSwipeEdge.Left ? 1 : -1
  const marginY = height * 0.07 * eased
  return {
    outgoing: {
      scale: 1 - 0.14 * eased,
      translationX: direction * width * (0.28 * eased + 0.1 * completion),
      translationY: Math.max(-marginY, Math.min(marginY, touchOffsetY * 0.32)),
      opacity: 1 - completion,
      cornerRadius: 24 * eased,
    },
  }
}
