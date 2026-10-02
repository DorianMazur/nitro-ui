import { NitroConfig } from '../../config/NitroConfig.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { includeHeader } from '../c++/includeNitroHeader.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import { indent } from '../../utils.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'

/** Formats the aliases and adapters owned by a single Swift type. */
export function createSwiftInteropFiles(
  name: string,
  imports: SourceImport[],
  declarations: string[],
  implementations: string[],
  externDeclarations: string[] = [],
  instantiations: string[] = []
): SourceFile[] {
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const includes = imports
    .map((i) => includeHeader(i, true))
    .filter(isNotDuplicate)
  const files: SourceFile[] = [
    {
      name: `${name}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      directory: 'bridge',
      content: `
${createFileMetadataString(`${name}.hpp`)}

#pragma once

${includes.join('\n')}

namespace swift { class String; }

${externDeclarations.join('\n')}

namespace ${namespace} {
  using ::swift::String;
  ${indent(declarations.join('\n'), '  ')}
} // namespace ${namespace}
`,
    },
  ]
  if (implementations.length > 0 || instantiations.length > 0) {
    files.push({
      name: `${name}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${name}.cpp`)}

#include "${getUmbrellaHeaderName()}"

${instantiations.join('\n')}

namespace ${namespace} {
  ${indent(implementations.join('\n\n'), '  ')}
} // namespace ${namespace}
`,
    })
  }
  return files
}
