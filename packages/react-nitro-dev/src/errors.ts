import { NitroModules } from 'nitro-modules'
import 'react-nitro-runtime'
import type { DevErrors } from './specs/DevErrors.nitro'

/** Shows warnings and errors until the returned cleanup function is called. */
export function installErrors() {
  const view = NitroModules.createHybridObject<DevErrors>('DevErrors')
  globalThis.__nitroLog = (level, message) => {
    if (level === 'warn' || level === 'error') {
      view.show(message, level === 'warn' ? 'Warning' : 'Error')
    }
  }

  return () => {
    globalThis.__nitroLog = undefined
    view.hide()
  }
}
