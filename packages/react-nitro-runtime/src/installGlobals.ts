import { NitroModules } from 'nitro-modules'
<<<<<<<< HEAD:apps/React Nitro Example/src/installGlobals.ts
import type { Logger } from 'react-nitro-core'
========
import type { Logger } from 'react-nitro-core/src/specs/Logger.nitro'
>>>>>>>> f0fd92e5f7578bfd0c87f7ec70d717a818c31454:packages/react-nitro-runtime/src/installGlobals.ts
import { formatConsoleArguments } from './formatConsoleArguments'

// TODO: Fix types

globalThis.process = {
  env: "development"
}

const performance = NitroModules.createHybridObject('Performance')
// @ts-expect-error We don't have any types for `Performance` yet and it doesnt even implement all APIs.
globalThis.performance = performance

const timers = NitroModules.createHybridObject('Timers')
globalThis.setTimeout = (callback, ms) => {
  // @ts-expect-error We don't have types for `Timers` yet
  return timers.setTimeout(callback, ms)
}
globalThis.clearTimeout = (timeoutId) => {
  // @ts-expect-error We don't have types for `Timers` yet
  return timers.clearTimeout(timeoutId)
}
globalThis.setInterval = (callback, ms) => {
  // @ts-expect-error We don't have types for `Timers` yet
  return timers.setInterval(callback, ms)
}
globalThis.clearInterval = (timeoutId) => {
  // @ts-expect-error We don't have types for `Timers` yet
  return timers.clearInterval(timeoutId)
}

const animationFrameScheduler = NitroModules.createHybridObject('AnimationFrameScheduler')
globalThis.requestAnimationFrame = (callback) => {
  // @ts-expect-error We can't import AnimationFrameScheduler (+ types) yet
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  // @ts-expect-error We can't import AnimationFrameScheduler (+ types) yet
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

const logger = NitroModules.createHybridObject<Logger>('Logger')
globalThis.console = {
  ...globalThis.console,
  log: (...data) => logger.info(formatConsoleArguments(data)),
  debug: (...data) => logger.debug(formatConsoleArguments(data)),
  info: (...data) => logger.info(formatConsoleArguments(data)),
  warn: (...data) => logger.warn(formatConsoleArguments(data)),
  error: (...data) => logger.error(formatConsoleArguments(data)),
}

declare global {
  var HermesInternal: {
    enqueueJob(fn: () => void): void
  }
}
globalThis.queueMicrotask = HermesInternal.enqueueJob
