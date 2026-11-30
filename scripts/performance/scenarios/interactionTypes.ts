import type { ThreadBenchmarkResult } from '@callstack/performance-analytics-react-nitro'

export type InteractionAction = 'text-input' | 'scroll'
export interface InteractionFrames {
  totalFrames: number
  jankyFrames: number
  droppedReports: number
  totalFrameTimeMs: number
  deadlineOverrunMs: number
}

export interface InteractionResult {
  window: ThreadBenchmarkResult
  frames: InteractionFrames
}

export type DriveInteraction = (action: InteractionAction) => Promise<void>
