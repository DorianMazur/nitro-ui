import type { SourceFile } from 'ts-morph'
import { NitroConfig } from './config/NitroConfig.js'
import { getHybridObjectDecoratorOptions } from './getHybridObjectDecoratorOptions.js'
import { HybridClassMetadataSchema } from './getHybridClassMetadata.js'
import { getHybridObjectNitroModuleConfig, indent } from './utils.js'

/** Preserve platform decorators and module ownership through declaration emit. */
export function createHybridClassMetadata({
  sourceFile,
  classNames,
}: {
  sourceFile: SourceFile
  classNames: readonly string[]
}): string {
  const classes = classNames.map((name) => sourceFile.getClassOrThrow(name))
  const entries = classes.map((declaration) => {
    const name = declaration.getNameOrThrow()
    const options = getHybridObjectDecoratorOptions(declaration, name)
    if (options == null) {
      throw new Error(`${name}: Cannot publish a class without platform options.`)
    }
    return [name, options]
  })
  const firstClass = classes[0]
  if (firstClass == null) {
    throw new Error('Cannot publish HybridClass metadata without classes.')
  }
  const config =
    getHybridObjectNitroModuleConfig(firstClass.getType()) ?? NitroConfig.current
  const metadata = HybridClassMetadataSchema.parse({
    version: 1,
    module: config.getModuleConfig(),
    classes: Object.fromEntries(entries),
  })
  const metadataCode = JSON.stringify(metadata, null, 2)
  return `
export type NitroMetadata = ${indent(metadataCode, '')}
`.trim()
}
