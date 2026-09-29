import { NitroModules } from 'nitro-modules'
import type { AnimationFrameScheduler, Logger, Performance, Timers } from 'react-nitro-core'
import { Networking as networking } from 'react-nitro-networking'
import type {} from './globals'
import { formatConsoleArguments } from './formatConsoleArguments'

type ConsoleLevel = 'warn' | 'error'
const consoleListeners = new Set<(level: ConsoleLevel, message: string, stack: string) => void>()

export function addConsoleListener(listener: (level: ConsoleLevel, message: string, stack: string) => void) {
  consoleListeners.add(listener)
  return () => { consoleListeners.delete(listener) }
}

function reportConsole(level: ConsoleLevel, data: unknown[]) {
  const message = formatConsoleArguments(data)
  logger[level](message)
  if (consoleListeners.size === 0) return
  const stack = new Error().stack?.split('\n').slice(3).join('\n') ?? ''
  for (const listener of consoleListeners) listener(level, message, stack)
}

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
globalThis.console = {
  ...globalThis.console,
  log: (...data) => logger.info(formatConsoleArguments(data)),
  debug: (...data) => logger.debug(formatConsoleArguments(data)),
  info: (...data) => logger.info(formatConsoleArguments(data)),
  warn: (...data) => reportConsole('warn', data),
  error: (...data) => reportConsole('error', data),
}

globalThis.queueMicrotask = HermesInternal.enqueueJob
