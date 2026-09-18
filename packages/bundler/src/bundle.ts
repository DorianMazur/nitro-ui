import { build } from 'rolldown'

export const inputOptions = {
  platform: 'neutral' as const,
  resolve: {
    mainFields: ['module', 'main'],
  },
}

export function bundle(entry: string, file?: string) {
  return build({
    ...inputOptions,
    input: entry,
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
    transform: { define: { 'import.meta.hot': 'undefined' } },
    write: Boolean(file),
  })
}
