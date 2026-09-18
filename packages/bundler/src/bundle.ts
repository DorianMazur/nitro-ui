import { build, type InputOptions } from 'rolldown'
import { resolve } from 'node:path'

export const inputOptions: InputOptions = {
  platform: 'neutral',
  resolve: {
    mainFields: ['module', 'main'],
  },
}

export function bundle(entry: string, file?: string) {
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
    transform: { define: { 'import.meta.hot': 'undefined' } },
    write: Boolean(file),
  })
}
