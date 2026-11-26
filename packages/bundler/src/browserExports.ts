import { dirname } from 'node:path'
import type { Plugin } from 'rolldown'
import { exactRegex } from 'rolldown/filter'
import { ResolverFactory } from 'rolldown/experimental'

/** Activate the browser export condition only for the package specifiers the app selected. */
export function browserExports(specifiers: string[] = []): Plugin | undefined {
  if (specifiers.length === 0) return undefined
  const patterns = specifiers.map(specifier => exactRegex(specifier))
  const imports = new ResolverFactory({ conditionNames: ['browser', 'import', 'default'], mainFields: ['module', 'main'] })
  const requires = imports.cloneWithOptions({ conditionNames: ['browser', 'require', 'default'], mainFields: ['module', 'main'] })
  return {
    name: 'browser-exports',
    resolveId: {
      filter: { id: patterns },
      handler(source, importer, options) {
        if (importer === undefined) return null
        const resolver = options.kind === 'require-call' ? requires : imports
        const directory = dirname(importer)
        const result = resolver.sync(directory, source)
        if (result.path === undefined) throw new Error(result.error ?? `Cannot resolve ${source} from ${importer}`)
        return result.path
      },
    },
  }
}
