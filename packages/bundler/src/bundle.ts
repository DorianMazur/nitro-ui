import { build } from 'rolldown'

export function bundleOptions(entry: string, file?: string) {
  return {
    input: entry,
    platform: 'neutral' as const,
    resolve: {
      mainFields: ['module', 'main'],
    },
    output: {
      file,
      format: 'iife' as const,
      name: 'NitroExample',
    },
  }
}

export function bundle(entry: string, file?: string) {
  return build({
    ...bundleOptions(entry, file),
    transform: { define: { 'import.meta.hot': 'undefined' } },
    write: Boolean(file),
  })
}
