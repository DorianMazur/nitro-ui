import { build, type InputOptions } from 'rolldown'
import { resolve } from 'node:path'

export const inputOptions: InputOptions = {
  platform: 'neutral',
  resolve: {
    mainFields: ['module', 'main'],
  },
}

export function bundle(entry: string, file?: string, development = false) {
  const app = resolve(entry)
  const virtualEntry = '\0nitro:entry'

  return build({
    ...inputOptions,
    input: virtualEntry,
    plugins: [{
      name: 'nitro-entry',
      resolveId(source, importer) {
        if (source === virtualEntry) return virtualEntry
        if (importer === virtualEntry) return this.resolve(source, app)
      },
      load(id) {
        if (id === virtualEntry) {
          return `import 'react-nitro-runtime'; import ${JSON.stringify(app)};`
        }
      },
    }],
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
    transform: {
      jsx: { runtime: 'automatic' },
      define: {
        'import.meta.hot': 'undefined',
        'process.env.NODE_ENV': JSON.stringify(development ? 'development' : 'production'),
      },
    },
    write: Boolean(file),
  })
}
