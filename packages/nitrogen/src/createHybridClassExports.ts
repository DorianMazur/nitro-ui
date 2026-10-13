import { createFileMetadataString } from './syntax/helpers.js'
import { indent } from './utils.js'
import type { SourceFile } from 'ts-morph'
import { createHybridClassTypes } from './createHybridClassTypes.js'

export interface HybridClassModule {
  sourceFile: SourceFile
  classNames: string[]
}

interface GeneratedModuleFile {
  name: string
  content: string
}

interface GeneratedHybridClassModule {
  directory: string
  files: GeneratedModuleFile[]
}

export function createHybridClassExports(
  modules: HybridClassModule[]
): GeneratedHybridClassModule[] {
  const names = new Set<string>()
  const generatedModules: GeneratedHybridClassModule[] = []
  for (const { sourceFile, classNames } of modules) {
    for (const name of classNames) {
      if (names.has(name)) {
        throw new Error(`Cannot export two HybridObject classes named "${name}".`)
      }
      names.add(name)
    }

    const directory = sourceFile.getFilePath().replace(/\.d\.ts$/, '')
    const typesCode = createHybridClassTypes({
      sourceFile: sourceFile,
      classNames: classNames,
    })
    const getters = classNames.map((name) => {
      const quotedName = JSON.stringify(name)
      const getterCode = `
get ${name}() {
  /** @type {import('./types').HybridClasses[${quotedName}]} */
  const value = NitroModules.getHybridClass(${quotedName})
  Object.defineProperty(this, ${quotedName}, { value: value, enumerable: true })
  return value
}
`.trim()
      return getterCode
    })
    const runtimeCode = `
const { NitroModules } = require('nitro-modules')

/** @type {import('./types').HybridClasses} */
const hybridClasses = {
  ${indent(getters.join(',\n'), '  ')}
}

module.exports = hybridClasses
`.trim()
    const javascriptCode = `
${createFileMetadataString('runtime.cjs')}

${indent(runtimeCode, '')}
`.trim()
    const classExports = classNames.map((name) => {
      const exportCode = `
export type ${name} = import('./types').HybridClasses['${name}']['prototype']
export { ${name} } from './runtime.cjs'
`.trim()
      return exportCode
    })
    const typeNames = [...sourceFile.getExportedDeclarations().keys()].filter(
      (name) => !classNames.includes(name)
    )
    let typeExports = ''
    if (typeNames.length > 0) {
      typeExports = `export type { ${typeNames.join(', ')} } from './types'`
    }
    const entryCode = `
${createFileMetadataString('index.ts')}

${indent(classExports.join('\n\n'), '')}
${indent(typeExports, '')}
`.trim()
    generatedModules.push({
      directory: directory,
      files: [
        { name: 'index.ts', content: entryCode },
        { name: 'runtime.cjs', content: javascriptCode },
        { name: 'types.ts', content: typesCode },
      ],
    })
  }
  return generatedModules
}
