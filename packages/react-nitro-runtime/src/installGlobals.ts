import { NitroModules } from 'nitro-modules'
import type { Logger } from 'react-nitro-core/src/specs/Logger.nitro'
import { Networking as networking } from 'react-nitro-networking'
import { formatConsoleArguments } from './formatConsoleArguments'
import { fetch, Headers, Request, Response } from 'nitro-fetch'

// TODO: Fix types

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

// @ts-expect-error Native fetch currently supports string URLs and a partial Response API.
globalThis.fetch = (url: string) => networking.fetch(url)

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

globalThis.fetch = fetch
globalThis.Headers = Headers
globalThis.Request = Request
globalThis.Response = Response

declare global {
  var HermesInternal: {
    enqueueJob(fn: () => void): void
  }
}
globalThis.queueMicrotask = HermesInternal.enqueueJob
