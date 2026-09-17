import { build } from 'rolldown'

export function bundle(entry: string, file?: string) {
  return build({
    input: entry,
    platform: 'neutral',
    write: Boolean(file),
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
  })
}
