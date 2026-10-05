import { indent } from '../../utils.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import {
  createFileMetadataString,
  escapeCppName,
  isNotDuplicate,
} from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getHybridObjectBridgeNames } from './SwiftHybridObjectHelpers.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { createSwiftInteropFiles } from './SwiftInteropFiles.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import type { Type } from '../types/Type.js'
import type { SwiftTypeImports } from './types/SwiftType.js'

// Swift cannot export signatures that refer to AnyJSON from another Swift module.
function needsOpaqueSignature(type: Type): boolean {
  return (
    !wrapSwiftType(type).canImportFromCpp &&
    getReferencedTypes(type).some((t) => t.kind === 'any-json')
  )
}

export function createSwiftHybridObjectCxxBridge(
  spec: HybridObjectSpec
): SourceFile[] {
  const hybridObjectNames = getHybridObjectName(spec.name)
  const swiftModuleName = spec.config.getIosModuleName()
  const cppNamespace = spec.config.getCxxNamespace('c++')
  const bridgeNames = getHybridObjectBridgeNames(new HybridObjectType(spec))
  const baseHybridObjects = spec.baseTypes.map((b) => ({
    name: getHybridObjectName(b.name),
    type: new HybridObjectType(b),
  }))
  const hasBase = baseHybridObjects.length > 0
  const cppHeaderDeclarations: string[] = []
  const cppMethodImplementations: string[] = []
  const swiftMethodImplementations: string[] = []
  const cppMethodRegistrations: string[] = []
  const cppResultAliases: string[] = []
  const cppResultImports: SwiftTypeImports = {
    requiredForwardDeclarations: [],
    requiredDeclarationIncludes: [
      {
        name: 'NitroModulesAppleCxx/Result.hpp',
        language: 'c++',
        space: 'system',
      },
    ],
    requiredImplementationIncludes: [],
  }

  function addBridgedMethod(
    method: Method,
    memberName: string,
    registrationKind: 'Method' | 'Getter' | 'Setter',
    isThrowing: boolean
  ) {
    const swiftResultType = wrapSwiftType(method.returnType)
    const swiftParameters = method.parameters.map(
      (p) => new Parameter(p.name, wrapSwiftType(p.type))
    )
    const swiftSpecializedMethod = new Method(
      `${method.name}_Swift`,
      swiftResultType,
      swiftParameters
    )
    cppHeaderDeclarations.push(method.getCode('c++', { override: true }))
    cppHeaderDeclarations.push(swiftSpecializedMethod.getCode('c++'))
    cppMethodImplementations.push(
      method.getCode(
        'c++',
        { classDefinitionName: hybridObjectNames.HybridTSpecSwift },
        `throw std::runtime_error("${spec.name}.${method.name}: direct C++ to Swift conversion is not yet implemented");`
      )
    )
    const returnsVoid = method.returnType.kind === 'void'
    const needsParameterPointers = method.parameters.map((p) =>
      needsOpaqueSignature(p.type)
    )
    // A class reference can cross the result boundary as an owned opaque pointer.
    const returnsRetainedObject =
      isThrowing && swiftResultType.kind === 'hybrid-object'
    // Swift cannot import Result<T> while a Swift-native T is incomplete.
    // Return Result<void> alongside its value buffer; Core constructs Result<T>.
    const needsResultPointer =
      needsOpaqueSignature(method.returnType) ||
      (isThrowing &&
        !swiftResultType.canImportFromCpp &&
        !returnsRetainedObject)
    const wrapsResult =
      isThrowing || needsResultPointer || needsParameterPointers.some(Boolean)
    let cppResultPayloadType = swiftResultType.getCode('c++')
    if (returnsRetainedObject) {
      cppResultPayloadType = 'void*'
    } else if (needsResultPointer) {
      cppResultPayloadType = 'void'
    }
    const cppResultAlias = `Result_${escapeCppName(cppResultPayloadType)}`
    if (wrapsResult) {
      cppResultAliases.push(
        `using ${cppResultAlias} = Result<${cppResultPayloadType}>;`
      )
      if (!needsResultPointer && !returnsRetainedObject) {
        cppResultImports.requiredForwardDeclarations.push(
          ...swiftResultType.requiredForwardDeclarations
        )
        cppResultImports.requiredDeclarationIncludes.push(
          ...swiftResultType.requiredDeclarationIncludes
        )
      }
    }
    const cppArguments = method.parameters.map((p, i) =>
      needsParameterPointers[i]
        ? `__${p.type.escapedName}Pointer`
        : p.type.escapedName
    )
    if (needsResultPointer) cppArguments.push('__outResult')
    let cppSwiftInvocation = `_swiftPart.${method.name}(${cppArguments.join(', ')})`
    if (needsResultPointer) {
      cppSwiftInvocation = `
withSwiftResult<${swiftResultType.getCode('c++')}>([&](void* __outResult) {
  return ${cppSwiftInvocation};
})
`.trim()
    }
    let cppMethodBody: string
    let cppResultAccess = '__result.'
    if (needsParameterPointers.some(Boolean)) {
      let cppResultType = `Result<${swiftResultType.getCode('c++')}>`
      if (returnsRetainedObject) cppResultType = 'Result<void*>'
      let cppBorrowedInvocation = `__result.emplace(${cppSwiftInvocation});`
      for (let i = method.parameters.length - 1; i >= 0; i--) {
        const parameter = method.parameters[i]!
        if (needsParameterPointers[i]) {
          // Do not unwind C++ exceptions through Swift's borrowed pointer scopes.
          cppBorrowedInvocation = `
NitroModulesAppleSwift::withSwiftValue(${parameter.type.escapedName}, [&](const void* __${parameter.type.escapedName}Pointer) {
  try {
    ${indent(cppBorrowedInvocation, '    ')}
  } catch (...) {
    __result.emplace(${cppResultType}::withError(std::current_exception()));
  }
});
`.trim()
        }
      }
      cppMethodBody = `
std::optional<${cppResultType}> __result;
${cppBorrowedInvocation}
`.trim()
      cppResultAccess = '__result->'
    } else if (wrapsResult) {
      cppMethodBody = `auto __result = ${cppSwiftInvocation};`
    } else {
      cppMethodBody = `return ${cppSwiftInvocation};`
    }
    if (wrapsResult) {
      cppMethodBody = `
${cppMethodBody}
if (${cppResultAccess}hasError()) [[unlikely]] {
  std::rethrow_exception(${cppResultAccess}error());
}
`.trim()
      if (returnsRetainedObject) {
        cppMethodBody = `
${cppMethodBody}
return ${swiftResultType.getCode('c++')}::fromUnsafe(${cppResultAccess}value());
`.trim()
      } else if (!returnsVoid) {
        cppMethodBody = `
${cppMethodBody}
return std::move(${cppResultAccess}value());
`.trim()
      }
    }
    cppMethodImplementations.push(
      swiftSpecializedMethod.getCode(
        'c++',
        { classDefinitionName: hybridObjectNames.HybridTSpecSwift },
        cppMethodBody
      )
    )
    cppMethodRegistrations.push(
      `prototype.registerHybrid${registrationKind}("${registrationKind === 'Method' ? method.name : memberName}", &${hybridObjectNames.HybridTSpecSwift}::${swiftSpecializedMethod.name});`
    )

    const swiftParameterDeclarations = swiftParameters.map((p, i) =>
      needsParameterPointers[i]
        ? `${p.type.escapedName}: UnsafeRawPointer`
        : p.getCode('swift')
    )
    if (needsResultPointer) {
      swiftParameterDeclarations.push('__outResult: UnsafeMutableRawPointer')
    }
    const swiftArguments = method.parameters.map((parameter, index) => {
      const swiftParameterType = wrapSwiftType(parameter.type)
      let swiftArgument = parameter.type.escapedName
      if (needsParameterPointers[index]) {
        swiftArgument = `${swiftArgument}.load(as: ${swiftParameterType.getCode('swift')}.self)`
      }
      return swiftParameterType.toSwift(swiftArgument)
    })
    const namedSwiftArguments = method.parameters
      .map((parameter, index) => `${parameter.name}: ${swiftArguments[index]}`)
      .join(', ')
    let swiftInvocation: string
    switch (registrationKind) {
      case 'Method': {
        let prefix = ''
        if (isThrowing) prefix = 'try '
        swiftInvocation = `${prefix}__implementation.${method.name}(${namedSwiftArguments})`
        break
      }
      case 'Getter':
        swiftInvocation = `__implementation.${memberName}`
        break
      case 'Setter':
        swiftInvocation = `__implementation.${memberName} = ${swiftArguments[0]!}`
        break
    }
    let swiftMethodBody = swiftInvocation
    let swiftReturnType = swiftResultType.getCode('swift')
    if (!returnsVoid) {
      let swiftConvertedResult = swiftResultType.fromSwift('value')
      if (returnsRetainedObject) swiftConvertedResult += '.toUnsafe()'
      swiftMethodBody = `let value = ${swiftInvocation}`
      if (needsResultPointer) {
        swiftMethodBody = `
${swiftMethodBody}
__outResult.assumingMemoryBound(to: ${swiftResultType.getCode('swift')}.self).initialize(to: ${swiftConvertedResult})
`.trim()
      } else if (wrapsResult) {
        swiftMethodBody = `
${swiftMethodBody}
return bridge.${cppResultAlias}.withValue(${swiftConvertedResult})
`.trim()
      } else {
        swiftMethodBody = `
${swiftMethodBody}
return ${swiftConvertedResult}
`.trim()
      }
    }
    if (wrapsResult) {
      swiftReturnType = `bridge.${cppResultAlias}`
      if (returnsVoid || needsResultPointer) {
        swiftMethodBody = `
${swiftMethodBody}
return bridge.${cppResultAlias}.withValue()
`.trim()
      }
    }
    if (isThrowing) {
      const swiftCatchBody = `return bridge.${cppResultAlias}.withError(error.toCpp())`
      swiftMethodBody = `
do {
  ${indent(swiftMethodBody, '  ')}
} catch {
  ${indent(swiftCatchBody, '  ')}
}
`.trim()
    }
    swiftMethodImplementations.push(
      `
public final func ${method.name}(${swiftParameterDeclarations.join(', ')}) -> ${swiftReturnType} {
  ${indent(swiftMethodBody, '  ')}
}
`.trim()
    )
  }
  cppHeaderDeclarations.push('// Properties')
  cppMethodImplementations.push('// Properties')
  swiftMethodImplementations.push('// Properties')
  for (const property of spec.properties) {
    addBridgedMethod(property.cppGetter, property.name, 'Getter', false)
    if (property.cppSetter)
      addBridgedMethod(property.cppSetter, property.name, 'Setter', false)
  }
  cppHeaderDeclarations.push('// Methods')
  cppMethodImplementations.push('// Methods')
  swiftMethodImplementations.push('// Methods')
  for (const method of spec.methods)
    addBridgedMethod(method, method.name, 'Method', true)

  const swiftBaseOverrides = baseHybridObjects.map((base) =>
    `
public override func getCxxPart() -> bridge.${getHybridObjectBridgeNames(base.type).strong} {
  let own: bridge.${bridgeNames.strong} = getCxxPart()
  return bridge.upcast_${spec.name}_to_${base.type.hybridObjectName}(own)
}
`.trim()
  )
  const swiftImports = [...spec.methods, ...spec.properties]
    .flatMap((m) => m.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
    .filter(isNotDuplicate)
  const swiftCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecCxx}.swift`)}
import NitroModulesAppleSwift
import CxxStdlib
import ${swiftModuleName}AppleCxx
${swiftImports.join('\n')}

/**
 * A class implementation that bridges ${hybridObjectNames.HybridTSpec} over to C++.
 * In C++, we cannot use Swift protocols - so we need to wrap it in a class to make it strongly defined.
 */
@_expose(Cxx)
open class ${hybridObjectNames.HybridTSpecCxx}${hasBase ? `: ${baseHybridObjects[0]!.name.HybridTSpecCxx}` : ''} {
  /**
   * The Swift <> C++ bridge's namespace (\`${spec.config.getSwiftBridgeNamespace('c++')}\`)
   * from \`${swiftModuleName}-Swift-Cxx-Bridge.hpp\`.
   * This contains specialized C++ templates, and C++ helper functions that can be accessed from Swift.
   */
  public typealias bridge = ${spec.config.getSwiftBridgeNamespace('swift')}

  /**
   * Holds an instance of the \`${hybridObjectNames.HybridTSpec}\` Swift protocol.
   */
  private let __implementation: any ${hybridObjectNames.HybridTSpec}

  /**
   * Holds a weak pointer to the C++ class that wraps the Swift class.
   */
  private var __cxxPart: bridge.${bridgeNames.weak} = .init()

  /**
   * Create a new \`${hybridObjectNames.HybridTSpecCxx}\` that wraps the given \`${hybridObjectNames.HybridTSpec}\`.
   */
  public init(_ implementation: any ${hybridObjectNames.HybridTSpec}) {
    self.__implementation = implementation
    ${hasBase ? 'super.init(implementation)' : ''}
  }

  /**
   * Get the actual \`${hybridObjectNames.HybridTSpec}\` instance this class wraps.
   */
  @inline(__always)
  public func get${hybridObjectNames.HybridTSpec}() -> any ${hybridObjectNames.HybridTSpec} {
    return __implementation
  }

  /**
   * Casts this instance to a retained unsafe raw pointer.
   * This acquires one additional strong reference on the object!
   */
  public ${hasBase ? 'override ' : ''}func toUnsafe() -> UnsafeMutableRawPointer {
    return Unmanaged.passRetained(self).toOpaque()
  }

  /**
   * Casts an unsafe pointer to a \`${hybridObjectNames.HybridTSpecCxx}\`.
   * The pointer has to be a retained opaque \`Unmanaged<${hybridObjectNames.HybridTSpecCxx}>\`.
   * This removes one strong reference from the object!
   */
  public ${hasBase ? 'override ' : ''}class func fromUnsafe(pointer: UnsafeMutableRawPointer) -> ${hybridObjectNames.HybridTSpecCxx} {
    return Unmanaged<${hybridObjectNames.HybridTSpecCxx}>.fromOpaque(pointer).takeRetainedValue()
  }

  /**
   * Gets (or creates) the C++ part of this Hybrid Object.
   * The C++ part is a \`${new HybridObjectType(spec).getCode('c++')}\`.
   */
  public func getCxxPart() -> bridge.${bridgeNames.strong} {
    let cached = __cxxPart.lock()
    if cached.use_count() > 0 {
      return cached
    }
    let value = bridge.${bridgeNames.create}(self.toUnsafe())
    __cxxPart = bridge.${bridgeNames.weakify}(value)
    return value
  }
  ${indent(swiftBaseOverrides.join('\n'), '  ')}

  // A static borrowing accessor lets C++ pass a const reference without copying it.
  // TODO: Remove this adapter and call the instance method directly once
  // https://github.com/swiftlang/swift/pull/92862 is merged and supported by our Swift toolchain.
  @_spi(NitroCxx)
  public static func getCxxPart(_ value: borrowing ${hybridObjectNames.HybridTSpecCxx}) -> bridge.${bridgeNames.strong} {
    return value.getCxxPart()
  }

  /**
   * Get the memory size of the Swift class (plus size of any other allocations)
   * so the JS VM can properly track it and garbage-collect the JS object if needed.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}var memorySize: Int {
    return MemoryHelper.getSizeOf(__implementation) + __implementation.memorySize
  }

  /**
   * Compares this object with the given [other] object for reference equality.
   */
  @inline(__always)
  public func equals(other: ${hybridObjectNames.HybridTSpecCxx}) -> Bool {
    return __implementation === other.__implementation
  }

  /**
   * Call dispose() on the Swift class.
   * This _may_ be called manually from JS.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}func dispose() {
    __implementation.dispose()
  }

  /**
   * Call toString() on the Swift class.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}func toString() -> String {
    return __implementation.toString()
  }

  ${indent(swiftMethodImplementations.join('\n\n'), '  ')}
}
`.trim()
  const cppBaseClasses = [
    `public virtual ${hybridObjectNames.HybridTSpec}`,
    ...baseHybridObjects.map(
      (b) => `public virtual ${b.name.HybridTSpecSwift}`
    ),
  ]
  const cppConstructorInitializers = [
    `HybridObject(${hybridObjectNames.HybridTSpec}::TAG)`,
    ...baseHybridObjects.map((b) => `${b.name.HybridTSpecSwift}(swiftPart)`),
    '_swiftPart(swiftPart)',
  ]
  const cppClassDeclaration = `
/**
 * The C++ part of ${hybridObjectNames.HybridTSpecCxx}.swift.
 *
 * ${hybridObjectNames.HybridTSpecSwift} accesses the concrete Swift wrapper and registers
 * its Swift signatures for JS. The base spec keeps the public C++ signatures.
 *
 * Once Swift can inherit from C++ classes, the Swift implementation could
 * inherit ${hybridObjectNames.HybridTSpec} directly to simplify this structure.
 */
class ${hybridObjectNames.HybridTSpecSwift}: ${cppBaseClasses.join(', ')} {
public:
  // Constructor from a Swift instance
  explicit ${hybridObjectNames.HybridTSpecSwift}(const ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx}& swiftPart):
    ${indent(cppConstructorInitializers.join(',\n'), '    ')} { }

public:
  // Get the Swift part
  ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx}& getSwiftPart() noexcept {
    return _swiftPart;
  }

  // HybridObject overrides
  size_t getExternalMemorySize() noexcept override {
    return _swiftPart.getMemorySize();
  }
  bool equals(const std::shared_ptr<HybridObject>& other) override {
    auto value = std::dynamic_pointer_cast<${hybridObjectNames.HybridTSpecSwift}>(other);
    return value && _swiftPart.equals(value->_swiftPart);
  }
  void dispose() override {
    _swiftPart.dispose();
  }
  std::string toString() override;

  ${indent(cppHeaderDeclarations.join('\n'), '  ')}

protected:
  void loadHybridMethods() override;

private:
  ${swiftModuleName}::${hybridObjectNames.HybridTSpecCxx} _swiftPart;
};
`.trim()
  const cppHeaderCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecSwift}.hpp`)}

#pragma once

#include "${hybridObjectNames.HybridTSpec}.hpp"
${baseHybridObjects.map((b) => `#include "${b.name.HybridTSpecSwift}.hpp"`).join('\n')}

// This implementation header is consumed only by C++ translation units.
#include "${getUmbrellaHeaderName()}"

namespace ${cppNamespace} {

  ${indent(cppClassDeclaration, '  ')}

} // namespace ${cppNamespace}
`.trim()
  const cppClassImplementation = `
std::string ${hybridObjectNames.HybridTSpecSwift}::toString() {
  return SwiftConverter<std::string>::fromSwift(_swiftPart.toString());
}

${cppMethodImplementations.join('\n\n')}

void ${hybridObjectNames.HybridTSpecSwift}::loadHybridMethods() {
  ${baseHybridObjects.map((b) => `${b.name.HybridTSpecSwift}::loadHybridMethods();`).join('\n  ')}
  ${hybridObjectNames.HybridTSpec}::loadHybridMethods();
  registerHybrids(this, [](Prototype& prototype) {
    ${indent(cppMethodRegistrations.join('\n'), '    ')}
  });
}
`.trim()
  const cppImplementationCode = `
${createFileMetadataString(`${hybridObjectNames.HybridTSpecSwift}.cpp`)}

#include "${hybridObjectNames.HybridTSpecSwift}.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter+String.hpp>
#include <NitroModulesSwiftBridge/SwiftResult.hpp>
#include <optional>

namespace ${cppNamespace} {

  ${indent(cppClassImplementation, '  ')}

} // namespace ${cppNamespace}
`.trim()
  const cppResultFiles: SourceFile[] = []
  const swiftRequiredImports: SourceImport[] = []
  if (cppResultAliases.length > 0) {
    const cppResultBridge = createSwiftInteropFiles(
      `${hybridObjectNames.HybridTSpecCxx}Results`,
      cppResultImports,
      cppResultAliases.filter(isNotDuplicate),
      []
    )
    cppResultFiles.push(...cppResultBridge.sourceFiles)
    swiftRequiredImports.push(cppResultBridge.cppHeaderImport)
  }
  return [
    ...cppResultFiles,
    {
      name: `${hybridObjectNames.HybridTSpecCxx}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: ['swift'],
      requiredImports: swiftRequiredImports,
    },
    {
      name: `${hybridObjectNames.HybridTSpecSwift}.hpp`,
      content: cppHeaderCode,
      language: 'c++',
      platform: 'ios',
      subdirectory: ['c++'],
    },
    {
      name: `${hybridObjectNames.HybridTSpecSwift}.cpp`,
      content: cppImplementationCode,
      language: 'c++',
      platform: 'ios',
      subdirectory: ['c++'],
    },
  ]
}
