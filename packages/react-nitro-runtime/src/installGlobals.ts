import { NitroModules } from 'nitro-modules'
import type { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { Networking as networking } from 'react-nitro-networking'
import type {} from './globals'
import { formatConsoleArguments } from './formatConsoleArguments'

globalThis.process = {
  env: "development"
}

const performance = NitroModules.createHybridObject<Performance>('Performance')
globalThis.performance = performance

const timers = NitroModules.createHybridObject<Timers>('Timers')
globalThis.setTimeout = (callback, ms) => {
  return timers.setTimeout(callback, ms)
}
globalThis.clearTimeout = (timeoutId) => {
  return timers.clearTimeout(timeoutId)
}
globalThis.setInterval = (callback, ms) => {
  return timers.setInterval(callback, ms)
}
globalThis.clearInterval = (timeoutId) => {
  return timers.clearInterval(timeoutId)
}

globalThis.fetch = (url) => networking.fetch(url)

const animationFrameScheduler = NitroModules.createHybridObject<AnimationFrameScheduler>('AnimationFrameScheduler')
globalThis.requestAnimationFrame = (callback) => {
  return animationFrameScheduler.requestAnimationFrame(callback)
}
globalThis.cancelAnimationFrame = (handle) => {
  return animationFrameScheduler.cancelAnimationFrame(handle)
}

const logger = NitroModules.createHybridObject<Logger>('Logger')
function log(level: 'debug' | 'info' | 'warn' | 'error', data: unknown[]) {
  const message = formatConsoleArguments(data)
  logger[level](message)
  // The bootstrap and app bundle share this hook even when globals are reinstalled.
  globalThis.__nitroLog?.(level, message)
}

globalThis.console = {
  ...globalThis.console,
  log: (...data) => log('info', data),
  debug: (...data) => log('debug', data),
  info: (...data) => log('info', data),
  warn: (...data) => log('warn', data),
  error: (...data) => log('error', data),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
