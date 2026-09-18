import { build } from 'rolldown'

export function bundle(entry: string, file?: string) {
  return build({
    input: entry,
    platform: 'neutral',
    resolve: {
      mainFields: ['module', 'main'],
    },
    write: Boolean(file),
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
  })
}
