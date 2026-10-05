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
  const bridgeHeaderName = NitroConfig.current.getSwiftBridgeHeaderName()
  const cppBridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const swiftModuleName = NitroConfig.current.getIosModuleName()
  const knownSwiftTypes = getAllKnownTypes('swift')
  const cppBridgeIncludes = files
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
  const cppHeaderDeclarations: string[] = []
  const cppImplementations: string[] = []
  const cppIncludes = knownSwiftTypes
    .flatMap((t) => t.getRequiredImports('c++'))
    .map((i) => includeHeader(i, true))
    .filter(isNotDuplicate)
  const cppForwardDeclarations = [
    'namespace swift { class String; }',
    'namespace NitroModulesAppleSwift { class AnyJSON; }',
  ]
  const cppImplementationIncludes: string[] = []

  for (const originalType of knownSwiftTypes) {
    const swiftType = wrapSwiftType(originalType)
    if (
      ['hybrid-object', 'struct', 'enum', 'record', 'variant'].includes(
        swiftType.kind
      )
    ) {
      const cppTypeName = swiftType.getCode('c++')
      const cppTypeNameParts = cppTypeName.split('::')
      cppForwardDeclarations.push(
        `namespace ${cppTypeNameParts.slice(0, -1).join('::')} { class ${cppTypeNameParts.at(-1)}; }`
      )
    }
    if (originalType.kind === 'hybrid-object') {
      const hybridObjectType = getTypeAs(originalType, HybridObjectType)
      const bridgeNames = getHybridObjectBridgeNames(hybridObjectType)
      const hybridObjectNames = getHybridObjectName(
        hybridObjectType.hybridObjectName
      )
      const swiftWrapperClass = `${hybridObjectType.sourceConfig.getIosModuleName()}::${hybridObjectNames.HybridTSpecCxx}`
      const cppImplementationClass =
        hybridObjectType.sourceConfig.getCxxNamespace(
          'c++',
          hybridObjectNames.HybridTSpecSwift
        )
      const createCppPartSignature = `${bridgeNames.strong} ${bridgeNames.create}(void* NON_NULL pointer)`
      const getSwiftPartSignature = `void* NON_NULL ${bridgeNames.get}(const ${bridgeNames.strong}& value)`
      cppHeaderDeclarations.push(
        `
using ${bridgeNames.strong} = ${hybridObjectType.getCode('c++')};
using ${bridgeNames.weak} = ${hybridObjectType.getCode('c++', { mode: 'weak' })};
inline ${bridgeNames.weak} ${bridgeNames.weakify}(const ${bridgeNames.strong}& value) { return value; }
`.trim(),
        `${createCppPartSignature};`,
        `${getSwiftPartSignature};`
      )

      let createCppPartBody: string
      let getSwiftPartBody: string
      if (hybridObjectType.sourceConfig.isExternalConfig) {
        cppImplementationIncludes.push(
          `#include <${hybridObjectType.sourceConfig.getIosModuleName()}/${hybridObjectType.sourceConfig.getSwiftBridgeHeaderName()}.hpp>`
        )
        const externalBridgeNamespace =
          hybridObjectType.sourceConfig.getSwiftBridgeNamespace('c++')
        const localBridgeNames = getHybridObjectBridgeNames(
          new HybridObjectType(
            hybridObjectType.hybridObjectName,
            hybridObjectType.implementationLanguage,
            [],
            NitroConfig.current
          )
        )
        createCppPartBody = `return ${externalBridgeNamespace}::${localBridgeNames.create}(pointer);`
        getSwiftPartBody = `return ${externalBridgeNamespace}::${localBridgeNames.get}(value);`
      } else {
        cppImplementationIncludes.push(
          `#include "${hybridObjectNames.HybridTSpecSwift}.hpp"`
        )
        createCppPartBody = `return std::make_shared<${cppImplementationClass}>(${swiftWrapperClass}::fromUnsafe(pointer));`
        getSwiftPartBody = `
auto wrapper = std::dynamic_pointer_cast<${cppImplementationClass}>(value);
if (!wrapper) throw std::runtime_error("${hybridObjectNames.HybridTSpec} is not implemented in Swift");
return wrapper->getSwiftPart().toUnsafe();
`.trim()
      }
      cppImplementations.push(
        `
${createCppPartSignature} {
  ${indent(createCppPartBody, '  ')}
}
`.trim(),
        `
${getSwiftPartSignature} {
  ${indent(getSwiftPartBody, '  ')}
}
`.trim()
      )
      for (const base of hybridObjectType.baseTypes) {
        cppHeaderDeclarations.push(
          `inline ${base.getCode('c++')} upcast_${hybridObjectType.hybridObjectName}_to_${base.hybridObjectName}(const ${bridgeNames.strong}& value) { return value; }`
        )
      }
    }
  }

  return [
    {
      name: `${bridgeHeaderName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${bridgeHeaderName}.hpp`)}
#pragma once

${cppIncludes.join('\n')}

${cppForwardDeclarations.filter(isNotDuplicate).join('\n')}

${cppBridgeIncludes.join('\n')}

// Concrete C++ template aliases and declarations callable from Swift.
// Definitions using Swift types live in the .cpp, after ${swiftModuleName}-Swift.h.
namespace ${cppBridgeNamespace} {
  using ::swift::String;
  ${indent(cppHeaderDeclarations.join('\n'), '  ')}
} // namespace ${cppBridgeNamespace}
`.trim(),
    },
    {
      name: `${bridgeHeaderName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${bridgeHeaderName}.cpp`)}
#include "${getUmbrellaHeaderName()}"
${cppImplementationIncludes.filter(isNotDuplicate).join('\n')}

namespace ${cppBridgeNamespace} {
  ${indent(cppImplementations.join('\n\n'), '  ')}
} // namespace ${cppBridgeNamespace}
`.trim(),
    },
  ]
}
