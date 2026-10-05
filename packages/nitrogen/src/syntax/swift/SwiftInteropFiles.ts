import { NitroConfig } from '../../config/NitroConfig.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { includeHeader } from '../c++/includeNitroHeader.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import { indent } from '../../utils.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'

/** Formats the aliases and adapters owned by a single Swift type. */
export function createSwiftInteropFiles(
  typeName: string,
  cppImports: SourceImport[],
  cppHeaderDeclarations: string[],
  cppImplementations: string[],
  cppExternTemplateDeclarations: string[] = [],
  cppTemplateInstantiations: string[] = []
): SourceFile[] {
  const cppNamespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const cppIncludes = cppImports
    .map((i) => includeHeader(i, true))
    .filter(isNotDuplicate)
  const sourceFiles: SourceFile[] = [
    {
      name: `${typeName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      directory: 'bridge',
      content: `
${createFileMetadataString(`${typeName}.hpp`)}

#pragma once

${cppIncludes.join('\n')}

namespace swift { class String; }

${cppExternTemplateDeclarations.join('\n')}

namespace ${cppNamespace} {
  using ::swift::String;
  ${indent(cppHeaderDeclarations.join('\n'), '  ')}
} // namespace ${cppNamespace}
`.trim(),
    },
  ]
  if (cppImplementations.length > 0 || cppTemplateInstantiations.length > 0) {
    sourceFiles.push({
      name: `${typeName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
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
  return sourceFiles
}
