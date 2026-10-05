import { NitroConfig } from '../../config/NitroConfig.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { includeHeader } from '../c++/includeNitroHeader.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import { indent } from '../../utils.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { SwiftTypeImports } from './types/SwiftType.js'

interface SwiftInteropFiles {
  sourceFiles: SourceFile[]
  cppHeaderImport: SourceImport
}

/** Formats the aliases and adapters owned by a single Swift type. */
export function createSwiftInteropFiles(
  typeName: string,
  cppImports: SwiftTypeImports,
  cppHeaderDeclarations: string[],
  cppImplementations: string[],
  cppExternTemplateDeclarations: string[] = [],
  cppTemplateInstantiations: string[] = []
): SwiftInteropFiles {
  const cppNamespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const cppIncludes = cppImports.requiredDeclarationIncludes
    .map((i) => includeHeader(i, true))
    .filter(isNotDuplicate)
  const cppHeaderPreamble = [
    cppIncludes.join('\n'),
    cppImports.requiredForwardDeclarations.filter(isNotDuplicate).join('\n'),
    cppExternTemplateDeclarations.join('\n'),
  ]
    .filter((section) => section.length > 0)
    .join('\n\n')
  const cppHeader: SourceFile = {
    name: `${typeName}.hpp`,
    language: 'c++',
    platform: 'ios',
    subdirectory: ['c++'],
    content: `
${createFileMetadataString(`${typeName}.hpp`)}

#pragma once

${cppHeaderPreamble}

namespace ${cppNamespace} {
  ${indent(cppHeaderDeclarations.join('\n'), '  ')}
} // namespace ${cppNamespace}
`.trim(),
  }
  const sourceFiles: SourceFile[] = [cppHeader]
  if (cppImplementations.length > 0 || cppTemplateInstantiations.length > 0) {
    sourceFiles.push({
      name: `${typeName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: ['c++'],
      content: `
${createFileMetadataString(`${typeName}.cpp`)}

#include "${getUmbrellaHeaderName()}"

${cppTemplateInstantiations.join('\n')}

namespace ${cppNamespace} {
  ${indent(cppImplementations.join('\n\n'), '  ')}
} // namespace ${cppNamespace}
`.trim(),
    })
  }
  return {
    sourceFiles,
    cppHeaderImport: {
      name: [...cppHeader.subdirectory, cppHeader.name].join('/'),
      language: 'c++',
      space: 'user',
    },
  }
}
