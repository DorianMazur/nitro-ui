import { NitroConfig } from '../../config/NitroConfig.js'
import { includeHeader } from '../../syntax/c++/includeNitroHeader.js'
import { getHybridObjectName } from '../../syntax/getHybridObjectName.js'
import {
  createFileMetadataString,
  isNotDuplicate,
} from '../../syntax/helpers.js'
import type { SourceFile } from '../../syntax/SourceFile.js'
import { getSwiftTypes } from '../../syntax/swift/getSwiftTypes.js'
import { getHybridObjectBridgeNames } from '../../syntax/swift/SwiftHybridObjectHelpers.js'
import { wrapSwiftType } from '../../syntax/swift/wrapSwiftType.js'
import { SwiftUnsupportedType } from '../../syntax/swift/types/SwiftUnsupportedType.js'
import { SwiftCallbackType } from '../../syntax/swift/types/SwiftCallbackType.js'
import { SwiftPromiseType } from '../../syntax/swift/types/SwiftPromiseType.js'
import { HybridObjectType } from '../../syntax/types/HybridObjectType.js'
import { getTypeAs } from '../../syntax/types/getTypeAs.js'
import { getUmbrellaHeaderName } from './createSwiftUmbrellaHeader.js'

export function createSwiftCxxBridge(): SourceFile[] {
  const name = NitroConfig.current.getSwiftBridgeHeaderName()
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
  const module = NitroConfig.current.getIosModuleName()
  const types = getSwiftTypes()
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
    implementations.push(
      `${signature} {\n  ${body.replaceAll('\n', '\n  ')}\n}`
    )
  }

  for (const original of types) {
    const type = wrapSwiftType(original)
    if (['hybrid-object', 'struct', 'enum', 'record'].includes(type.kind)) {
      const cpp = type.getCode('c++')
      const parts = cpp.split('::')
      forward.push(
        `namespace ${parts.slice(0, -1).join('::')} { class ${parts.at(-1)}; }`
      )
    }
    if (type instanceof SwiftUnsupportedType)
      declarations.push(
        `using ${type.specializationName} = ${type.getCode('c++')};`
      )
    if (type instanceof SwiftPromiseType) {
      const alias = type.specializationName
      const value = type.resultingType.getCode('c++')
      declarations.push(`using ${alias} = ${type.getCode('c++')};`)
      functionBody(`${alias} create_${alias}()`, `return ${alias}::pending();`)
      functionBody(
        `void resolve_${alias}(const ${alias}& promise, const void* NULLABLE value)`,
        `SwiftPromise<${value}>::resolve(promise, value);`
      )
      functionBody(
        `void listen_${alias}(const ${alias}& promise, std::function<void(const void* NULLABLE)> listener)`,
        `SwiftPromise<${value}>::listen(promise, std::move(listener));`
      )
      functionBody(
        `void reject_${alias}(const ${alias}& promise, std::exception_ptr error)`,
        'promise.reject(std::move(error));'
      )
      functionBody(
        `void listenError_${alias}(const ${alias}& promise, std::function<void(const std::exception_ptr&)> listener)`,
        'promise.addOnRejectedListener(std::move(listener));'
      )
    }
    if (type instanceof SwiftCallbackType) {
      const alias = type.specializationName
      const result = type.returnType.getCode('c++')
      const pointers = type.parameters.map(
        (_, i) => `const void* NULLABLE arg${i}`
      )
      const params = [`const ${alias}& callback`, ...pointers].join(', ')
      const values = type.parameters
        .map((p, i) => `copySwiftValue<${p.getCode('c++')}>(arg${i})`)
        .join(', ')
      const args = type.parameters
        .map(
          (p, i) =>
            `${p.canBePassedByReference ? 'const ' : ''}${p.getCode('c++')}${p.canBePassedByReference ? '&' : ''} arg${i}`
        )
        .join(', ')
      const addresses = [
        'result',
        ...type.parameters.map(
          (_, i) => `::swift::_impl::getOpaquePointer(arg${i})`
        ),
      ].join(', ')
      const closureType = `std::function<void(void* NULLABLE${pointers.length ? ', ' + pointers.map(() => 'const void* NULLABLE').join(', ') : ''})>`
      declarations.push(
        `using ${alias} = ${type.getCode('c++', { includeNameInfo: false })};`
      )
      functionBody(
        `${alias} create_${alias}(${closureType} closure)`,
        `return ${alias}::make([closure = std::move(closure)](${args}) -> ${result} {
    return withSwiftResult<${result}>([&](void* result) -> std::exception_ptr {
      closure(${addresses});
      return nullptr;
    });
  });`
      )
      functionBody(
        `void callSync_${alias}(${params}, void* NULLABLE result)`,
        type.returnType.kind === 'void'
          ? `callback.callSync(${values});`
          : `initializeSwiftValue(result, callback.callSync(${values}));`
      )
      functionBody(
        `Promise<${result}> callAsync_${alias}(${params})`,
        `return callback.callAsync(${values});`
      )
      functionBody(
        `void callAndForget_${alias}(${params})`,
        `callback.callAndForget(${values});`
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

#include <NitroModulesAppleCxx/SwiftInterop.hpp>
${includes.join('\n')}

${forward.filter(isNotDuplicate).join('\n')}

// Concrete C++ template aliases and declarations callable from Swift.
// Definitions using Swift types live in the .cpp, after ${module}-Swift.h.
namespace ${namespace} {
using ::swift::String;
${declarations.join('\n')}
}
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
${implementations.join('\n\n')}
}
`,
    },
  ]
}
