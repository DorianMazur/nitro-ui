import { indent } from '../../utils.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import type { SourceFile } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { getHybridObjectBridgeNames } from './SwiftHybridObjectHelpers.js'
import { wrapSwiftType } from './wrapSwiftType.js'

export function createSwiftHybridObjectCxxBridge(
  spec: HybridObjectSpec
): SourceFile[] {
  const name = getHybridObjectName(spec.name)
  const module = spec.config.getIosModuleName()
  const namespace = spec.config.getCxxNamespace('c++')
  const bridge = getHybridObjectBridgeNames(new HybridObjectType(spec))
  const bases = spec.baseTypes.map((b) => ({
    name: getHybridObjectName(b.name),
    type: new HybridObjectType(b),
  }))
  const hasBase = bases.length > 0
  const declarations: string[] = []
  const implementations: string[] = []
  const swift: string[] = []
  const registrations: string[] = []

  function add(
    method: Method,
    call: string,
    registration: 'Method' | 'Getter' | 'Setter',
    throwing: boolean
  ) {
    const result = wrapSwiftType(method.returnType)
    const parameters = method.parameters.map(
      (p) => new Parameter(p.name, wrapSwiftType(p.type))
    )
    const specialized = new Method(`${method.name}_Swift`, result, parameters)
    declarations.push(method.getCode('c++', { override: true }))
    declarations.push(specialized.getCode('c++'))
    implementations.push(
      method.getCode(
        'c++',
        { classDefinitionName: name.HybridTSpecSwift },
        `throw std::runtime_error("${spec.name}.${method.name}: direct C++ to Swift conversion is not yet implemented");`
      )
    )
    const isVoid = method.returnType.kind === 'void'
    const argumentsCpp = method.parameters.map((p) => p.type.escapedName)
    if (throwing) argumentsCpp.push('__error')
    const invoke = `_swiftPart.${method.name}(${argumentsCpp.join(', ')})`
    let cppBody: string
    if (throwing) {
      const invokeStatement = isVoid ? `${invoke};` : `auto __result = ${invoke};`
      cppBody = `std::exception_ptr __error;
${invokeStatement}
if (__error) [[unlikely]] {
  std::rethrow_exception(__error);
}`
      if (!isVoid) cppBody += '\nreturn __result.get();'
    } else {
      cppBody = `return ${invoke};`
    }
    implementations.push(
      specialized.getCode(
        'c++',
        { classDefinitionName: name.HybridTSpecSwift },
        cppBody
      )
    )
    registrations.push(
      `prototype.registerHybrid${registration}("${registration === 'Method' ? method.name : call}", &${name.HybridTSpecSwift}::${specialized.name});`
    )

    const paramsSwift = parameters.map((p) => p.getCode('swift'))
    if (throwing) paramsSwift.push('__error: inout std.exception_ptr')
    const pass = method.parameters
      .map(
        (p) => `${p.name}: ${wrapSwiftType(p.type).toSwift(p.type.escapedName)}`
      )
      .join(', ')
    let expression: string
    switch (registration) {
      case 'Method': {
        let prefix = ''
        if (throwing) prefix = 'try '
        expression = `${prefix}__implementation.${method.name}(${pass})`
        break
      }
      case 'Getter':
        expression = `__implementation.${call}`
        break
      case 'Setter': {
        const parameter = method.parameters[0]!
        const value = wrapSwiftType(parameter.type).toSwift(
          parameter.type.escapedName
        )
        expression = `__implementation.${call} = ${value}`
        break
      }
    }
    let body = expression
    let swiftReturnType = result.getCode('swift')
    if (!isVoid) {
      body = `let value = ${expression}\nreturn ${result.fromSwift('value')}`
      if (throwing) swiftReturnType = `(${swiftReturnType})?`
    }
    if (throwing) {
      let onError = '__error = error.toCpp()'
      if (!isVoid) onError += '\nreturn nil'
      body = `do {\n  ${indent(body, '  ')}\n} catch {\n  ${indent(onError, '  ')}\n}`
    }
    swift.push(
      `public final func ${method.name}(${paramsSwift.join(', ')}) -> ${swiftReturnType} {\n  ${indent(body, '  ')}\n}`
    )
  }
  declarations.push('// Properties')
  implementations.push('// Properties')
  swift.push('// Properties')
  for (const property of spec.properties) {
    add(property.cppGetter, property.name, 'Getter', false)
    if (property.cppSetter)
      add(property.cppSetter, property.name, 'Setter', false)
  }
  declarations.push('// Methods')
  implementations.push('// Methods')
  swift.push('// Methods')
  for (const method of spec.methods) add(method, method.name, 'Method', true)

  const baseOverrides = bases.map(
    (
      base
    ) => `public override func getCxxPart() -> bridge.${getHybridObjectBridgeNames(base.type).strong} {
  let own: bridge.${bridge.strong} = getCxxPart()
  return bridge.upcast_${spec.name}_to_${base.type.hybridObjectName}(own)
}`
  )
  const imports = [...spec.methods, ...spec.properties]
    .flatMap((m) => m.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
    .filter(isNotDuplicate)
  const swiftCode = `
${createFileMetadataString(`${name.HybridTSpecCxx}.swift`)}
import NitroModulesAppleSwift
import CxxStdlib
import ${module}AppleCxx
${imports.join('\n')}

/**
 * A class implementation that bridges ${name.HybridTSpec} over to C++.
 * In C++, we cannot use Swift protocols - so we need to wrap it in a class to make it strongly defined.
 */
@_expose(Cxx)
open class ${name.HybridTSpecCxx}${hasBase ? `: ${bases[0]!.name.HybridTSpecCxx}` : ''} {
  /**
   * The Swift <> C++ bridge's namespace (\`${spec.config.getSwiftBridgeNamespace('c++')}\`)
   * from \`${module}-Swift-Cxx-Bridge.hpp\`.
   * This contains specialized C++ templates, and C++ helper functions that can be accessed from Swift.
   */
  public typealias bridge = ${spec.config.getSwiftBridgeNamespace('swift')}

  /**
   * Holds an instance of the \`${name.HybridTSpec}\` Swift protocol.
   */
  private let __implementation: any ${name.HybridTSpec}

  /**
   * Holds a weak pointer to the C++ class that wraps the Swift class.
   */
  private var __cxxPart: bridge.${bridge.weak} = .init()

  /**
   * Create a new \`${name.HybridTSpecCxx}\` that wraps the given \`${name.HybridTSpec}\`.
   */
  public init(_ implementation: any ${name.HybridTSpec}) {
    self.__implementation = implementation
    ${hasBase ? 'super.init(implementation)' : ''}
  }

  /**
   * Get the actual \`${name.HybridTSpec}\` instance this class wraps.
   */
  @inline(__always)
  public func get${name.HybridTSpec}() -> any ${name.HybridTSpec} {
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
   * Casts an unsafe pointer to a \`${name.HybridTSpecCxx}\`.
   * The pointer has to be a retained opaque \`Unmanaged<${name.HybridTSpecCxx}>\`.
   * This removes one strong reference from the object!
   */
  public ${hasBase ? 'override ' : ''}class func fromUnsafe(pointer: UnsafeMutableRawPointer) -> ${name.HybridTSpecCxx} {
    return Unmanaged<${name.HybridTSpecCxx}>.fromOpaque(pointer).takeRetainedValue()
  }

  /**
   * Gets (or creates) the C++ part of this Hybrid Object.
   * The C++ part is a \`${new HybridObjectType(spec).getCode('c++')}\`.
   */
  public func getCxxPart() -> bridge.${bridge.strong} {
    let cached = __cxxPart.lock()
    if cached.use_count() > 0 {
      return cached
    }
    let value = bridge.${bridge.create}(self.toUnsafe())
    __cxxPart = bridge.${bridge.weakify}(value)
    return value
  }
  ${indent(baseOverrides.join('\n'), '  ')}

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
  public func equals(other: ${name.HybridTSpecCxx}) -> Bool {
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

  ${indent(swift.join('\n\n'), '  ')}
}
`
  const cppBases = [
    `public virtual ${name.HybridTSpec}`,
    ...bases.map((b) => `public virtual ${b.name.HybridTSpecSwift}`),
  ]
  const ctors = [
    `HybridObject(${name.HybridTSpec}::TAG)`,
    ...bases.map((b) => `${b.name.HybridTSpecSwift}(swiftPart)`),
    '_swiftPart(swiftPart)',
  ]
  const cppClass = `
/**
 * The C++ part of ${name.HybridTSpecCxx}.swift.
 *
 * ${name.HybridTSpecSwift} accesses the concrete Swift wrapper and registers
 * its Swift signatures for JS. The base spec keeps the public C++ signatures.
 *
 * Once Swift can inherit from C++ classes, the Swift implementation could
 * inherit ${name.HybridTSpec} directly to simplify this structure.
 */
class ${name.HybridTSpecSwift}: ${cppBases.join(', ')} {
public:
  // Constructor from a Swift instance
  explicit ${name.HybridTSpecSwift}(const ${module}::${name.HybridTSpecCxx}& swiftPart):
    ${indent(ctors.join(',\n'), '    ')} { }

public:
  // Get the Swift part
  ${module}::${name.HybridTSpecCxx}& getSwiftPart() noexcept {
    return _swiftPart;
  }

  // HybridObject overrides
  size_t getExternalMemorySize() noexcept override {
    return _swiftPart.getMemorySize();
  }
  bool equals(const std::shared_ptr<HybridObject>& other) override {
    auto value = std::dynamic_pointer_cast<${name.HybridTSpecSwift}>(other);
    return value && _swiftPart.equals(value->_swiftPart);
  }
  void dispose() override {
    _swiftPart.dispose();
  }
  std::string toString() override;

  ${indent(declarations.join('\n'), '  ')}

protected:
  void loadHybridMethods() override;

private:
  ${module}::${name.HybridTSpecCxx} _swiftPart;
};
`.trim()
  const cppHeader = `
${createFileMetadataString(`${name.HybridTSpecSwift}.hpp`)}

#pragma once

#include "${name.HybridTSpec}.hpp"
${bases.map((b) => `#include "${b.name.HybridTSpecSwift}.hpp"`).join('\n')}

// This implementation header is consumed only by C++ translation units.
#include "${getUmbrellaHeaderName()}"

namespace ${namespace} {

  ${indent(cppClass, '  ')}

} // namespace ${namespace}
`
  const cppImplementation = `std::string ${name.HybridTSpecSwift}::toString() {
  return SwiftConverter<std::string>::fromSwift(_swiftPart.toString());
}

${implementations.join('\n\n')}

void ${name.HybridTSpecSwift}::loadHybridMethods() {
  ${bases.map((b) => `${b.name.HybridTSpecSwift}::loadHybridMethods();`).join('\n  ')}
  ${name.HybridTSpec}::loadHybridMethods();
  registerHybrids(this, [](Prototype& prototype) {
    ${indent(registrations.join('\n'), '    ')}
  });
}`
  const cppCode = `
${createFileMetadataString(`${name.HybridTSpecSwift}.cpp`)}

#include "${name.HybridTSpecSwift}.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter+String.hpp>

namespace ${namespace} {

  ${indent(cppImplementation, '  ')}

} // namespace ${namespace}
`
  return [
    {
      name: `${name.HybridTSpecCxx}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
    {
      name: `${name.HybridTSpecSwift}.hpp`,
      content: cppHeader,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
    },
    {
      name: `${name.HybridTSpecSwift}.cpp`,
      content: cppCode,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
    },
  ]
}
