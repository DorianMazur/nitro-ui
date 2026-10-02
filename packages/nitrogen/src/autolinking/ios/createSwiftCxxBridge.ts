import { indent } from '../../utils.js'
import { NitroConfig } from '../../config/NitroConfig.js'
import { includeHeader } from '../../syntax/c++/includeNitroHeader.js'
import { getHybridObjectName } from '../../syntax/getHybridObjectName.js'
import {
  createFileMetadataString,
  isNotDuplicate,
} from '../../syntax/helpers.js'
import type { SourceFile } from '../../syntax/SourceFile.js'
import { getAllKnownTypes } from '../../syntax/createType.js'
import { getHybridObjectBridgeNames } from '../../syntax/swift/SwiftHybridObjectHelpers.js'
import { wrapSwiftType } from '../../syntax/swift/wrapSwiftType.js'
import { HybridObjectType } from '../../syntax/types/HybridObjectType.js'
import { getTypeAs } from '../../syntax/types/getTypeAs.js'
import { getUmbrellaHeaderName } from './createSwiftUmbrellaHeader.js'

export function createSwiftCxxBridge(files: SourceFile[]): SourceFile[] {
  const name = NitroConfig.current.getSwiftBridgeHeaderName()
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const module = NitroConfig.current.getIosModuleName()
  const types = getAllKnownTypes('swift')
  const headers = files
    .filter(
      (f) =>
        f.platform === 'ios' &&
        f.directory === 'bridge' &&
        f.name.endsWith('.hpp')
    )
    .map(
      (f) =>
        `#include "${[f.directory ?? f.language, ...f.subdirectory, f.name].join('/')}"`
    )
    .filter(isNotDuplicate)
  const declarations: string[] = []
  const implementations: string[] = []
  const includes = types
    .flatMap((t) => t.getRequiredImports('c++'))
    .map((i) => includeHeader(i, true))
    .filter(isNotDuplicate)
  const forward = [
    'namespace swift { class String; }',
    'namespace NitroModulesAppleSwift { class AnyJSON; }',
  ]
  const implementationIncludes: string[] = []

  function functionBody(signature: string, body: string) {
    declarations.push(`${signature};`)
    implementations.push(`${signature} {\n  ${indent(body, '  ')}\n}`)
  }

  for (const original of types) {
    const type = wrapSwiftType(original)
    if (
      ['hybrid-object', 'struct', 'enum', 'record', 'variant'].includes(
        type.kind
      )
    ) {
      const cpp = type.getCode('c++')
      const parts = cpp.split('::')
      forward.push(
        `namespace ${parts.slice(0, -1).join('::')} { class ${parts.at(-1)}; }`
      )
    }
    if (original.kind === 'hybrid-object') {
      const hybrid = getTypeAs(original, HybridObjectType)
      const names = getHybridObjectBridgeNames(hybrid)
      const swift = getHybridObjectName(hybrid.hybridObjectName)
      const swiftClass = `${hybrid.sourceConfig.getIosModuleName()}::${swift.HybridTSpecCxx}`
      const cppClass = hybrid.sourceConfig.getCxxNamespace(
        'c++',
        swift.HybridTSpecSwift
      )
      declarations.push(`using ${names.strong} = ${hybrid.getCode('c++')};
using ${names.weak} = ${hybrid.getCode('c++', { mode: 'weak' })};
inline ${names.weak} ${names.weakify}(const ${names.strong}& value) { return value; }`)
      if (hybrid.sourceConfig.isExternalConfig) {
        implementationIncludes.push(
          `#include <${hybrid.sourceConfig.getIosModuleName()}/${hybrid.sourceConfig.getSwiftBridgeHeaderName()}.hpp>`
        )
        const external = hybrid.sourceConfig.getSwiftBridgeNamespace('c++')
        const localName = getHybridObjectBridgeNames(
          new HybridObjectType(
            hybrid.hybridObjectName,
            hybrid.implementationLanguage,
            [],
            NitroConfig.current
          )
        )
        functionBody(
          `${names.strong} ${names.create}(void* NON_NULL pointer)`,
          `return ${external}::${localName.create}(pointer);`
        )
        functionBody(
          `void* NON_NULL ${names.get}(const ${names.strong}& value)`,
          `return ${external}::${localName.get}(value);`
        )
      } else {
        implementationIncludes.push(`#include "${swift.HybridTSpecSwift}.hpp"`)
        functionBody(
          `${names.strong} ${names.create}(void* NON_NULL pointer)`,
          `return std::make_shared<${cppClass}>(${swiftClass}::fromUnsafe(pointer));`
        )
        functionBody(
          `void* NON_NULL ${names.get}(const ${names.strong}& value)`,
          `auto wrapper = std::dynamic_pointer_cast<${cppClass}>(value);
if (!wrapper) throw std::runtime_error("${swift.HybridTSpec} is not implemented in Swift");
return wrapper->getSwiftPart().toUnsafe();`
        )
      }
      for (const base of hybrid.baseTypes) {
        declarations.push(
          `inline ${base.getCode('c++')} upcast_${hybrid.hybridObjectName}_to_${base.hybridObjectName}(const ${names.strong}& value) { return value; }`
        )
      }
    }
  }

  return [
    {
      name: `${name}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${name}.hpp`)}
#pragma once

${includes.join('\n')}

${forward.filter(isNotDuplicate).join('\n')}

${headers.join('\n')}

// Concrete C++ template aliases and declarations callable from Swift.
// Definitions using Swift types live in the .cpp, after ${module}-Swift.h.
namespace ${namespace} {
  using ::swift::String;
  ${indent(declarations.join('\n'), '  ')}
} // namespace ${namespace}
`,
    },
    {
      name: `${name}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${name}.cpp`)}
#include "${getUmbrellaHeaderName()}"
${implementationIncludes.filter(isNotDuplicate).join('\n')}

namespace ${namespace} {
  ${indent(implementations.join('\n\n'), '  ')}
} // namespace ${namespace}
`,
    },
  ]
}
