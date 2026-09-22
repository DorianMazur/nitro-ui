import { NitroModules } from 'nitro-modules'
import 'react-nitro-runtime'
import type { DevErrors } from './specs/DevErrors.nitro'

/** Shows console warnings and errors in the app. The returned function removes the hook and clears the sheet. */
export function installErrors(serverURL: string) {
  const view = NitroModules.createHybridObject<DevErrors>('DevErrors')
  view.configure(serverURL)
  globalThis.__nitroLog = (level, message) => {
    if (level === 'warn' || level === 'error') {
      const stack = /\n\s+at /.test(message) ? '' : new Error().stack?.split('\n').slice(1).join('\n') ?? ''
      view.show(stack === '' ? message : `${message}\n${stack}`, level === 'warn' ? 'Warning' : 'Error')
    }
  }

  return () => {
    globalThis.__nitroLog = undefined
    view.hide()
  }
}
