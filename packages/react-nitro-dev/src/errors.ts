import { NitroModules } from 'nitro-modules'
// Reaches into the runtime so reports match native logs; the logger listener removes this.
import { formatConsoleArguments } from 'react-nitro-runtime/src/formatConsoleArguments'
import type { DevErrors } from './specs/DevErrors.nitro'

/** Shows console warnings and errors in the app. */
export function installErrors(serverURL: string) {
  const view = NitroModules.createHybridObject<DevErrors>('DevErrors')
  view.configure(serverURL)
  // TODO: Replace these console overrides with Logger.setOnLogListener when available.
  const original = { warn: console.warn, error: console.error }

  for (const level of ['warn', 'error'] as const) {
    console[level] = (...data) => {
      original[level](...data)
      const message = formatConsoleArguments(data)
      const stack = /\n\s+at /.test(message) ? '' : new Error().stack?.split('\n').slice(1).join('\n') ?? ''
      // TODO: Title uncaught render errors "Render Error", with their component stack, once
      // react-nitro-renderer reports them; it only logs "React Nitro Renderer Error:" today.
      // TODO: Show uncaught exceptions as "Uncaught Error" once react-nitro-runtime has a global error handler.
      // TODO: Check whether our Hermes build exposes HermesInternal.enablePromiseRejectionTracker,
      // and report "Unhandled Promise Rejection" with it.
      view.show(stack === '' ? message : `${message}\n${stack}`, level === 'warn' ? 'Console Warning' : 'Console Error')
    }
  }

  return () => {
    console.warn = original.warn
    console.error = original.error
    view.hide()
  }
}
