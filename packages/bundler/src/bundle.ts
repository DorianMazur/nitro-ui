import { resolve } from 'node:path'
import { build, type InputOptions } from 'rolldown'

export const inputOptions: InputOptions = {
  platform: 'neutral',
  resolve: {
    mainFields: ['module', 'main'],
  },
}

export function bundleApp(entry: string, file: string) {
  return bundle(entry, file, false)
}

// The dev server sends this before the app bundle.
export function bundleDevClient(file?: string) {
  return bundle(resolve(import.meta.dir, 'client/index.ts'), file, true)
}

function bundle(entry: string, file: string | undefined, development: boolean) {
  const app = resolve(entry)
  const virtualEntry = '\0nitro:entry'

  return build({
    ...inputOptions,
    input: virtualEntry,
    // Install runtime globals before the app runs.
    plugins: [{
      name: 'nitro-entry',
      resolveId(source, importer) {
        if (source === virtualEntry) return source
        if (importer === virtualEntry) return this.resolve(source, app)
        return null
      },
      load(id) {
        if (id === virtualEntry) return `import 'react-nitro-runtime'; import ${JSON.stringify(app)};`
        return null
      },
    }],
    // Hermes loads this as one script, without a module loader.
    output: { file, format: 'iife' },
    write: file !== undefined,
    transform: {
      jsx: { runtime: 'automatic' },
      define: {
        __DEV__: development ? 'true' : 'false',
        'import.meta.hot': 'undefined',
        'process.env.NODE_ENV': JSON.stringify(development ? 'development' : 'production'),
      },
    },
  })
}
