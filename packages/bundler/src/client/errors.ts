// Match the runtime's console logs until Logger supports a listener.
import { formatConsoleArguments } from 'react-nitro-runtime/src/formatConsoleArguments'
import type { DevErrors } from 'react-nitro-dev'

/** Shows console warnings and errors in the app. */
export function installErrors(view: DevErrors, serverURL: string) {
  view.configure(serverURL)
  // TODO: Replace these console overrides with Logger.setOnLogListener when available.
  const original = { warn: console.warn, error: console.error }

  for (const level of ['warn', 'error'] as const) {
    console[level] = (...data) => {
      original[level](...data)
      const message = formatConsoleArguments(data)
      const stack = /\n\s+at /.test(message) ? '' : new Error().stack?.split('\n').slice(1).join('\n') ?? ''
      view.show(stack === '' ? message : `${message}\n${stack}`, level === 'warn' ? 'Console Warning' : 'Console Error')
    }
  }

  return () => {
    console.warn = original.warn
    console.error = original.error
    view.hide()
  }
}
