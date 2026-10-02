import { indent } from '../../utils.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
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
    registration: string,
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
    const opaqueParameters = method.parameters.map((p) =>
      getReferencedTypes(p.type).some((t) => t.kind === 'any-json')
    )
    const argumentsCpp = method.parameters.map((p, i) =>
      opaqueParameters[i]
        ? `::swift::_impl::getOpaquePointer(${p.type.escapedName})`
        : p.type.escapedName
    )
    if (method.returnType.kind !== 'void') argumentsCpp.push('result')
    const invoke = `_swiftPart.${method.name}(${argumentsCpp.join(', ')})`
    implementations.push(
      specialized.getCode(
        'c++',
        { classDefinitionName: name.HybridTSpecSwift },
        `return withSwiftResult<${result.getCode('c++')}>([&](void* result) { return ${invoke}; });`
      )
    )
    registrations.push(
      `prototype.registerHybrid${registration}("${registration === 'Method' ? method.name : call}", &${name.HybridTSpecSwift}::${specialized.name});`
    )

    const paramsSwift = parameters.map((p, i) =>
      opaqueParameters[i]
        ? `${p.type.escapedName}: UnsafeRawPointer`
        : p.getCode('swift')
    )
    if (method.returnType.kind !== 'void')
      paramsSwift.push('__outResult: UnsafeMutableRawPointer')
    const valueSwift = (p: Parameter, i: number) =>
      opaqueParameters[i]
        ? `${p.type.escapedName}.load(as: ${wrapSwiftType(p.type).getCode('swift')}.self)`
        : p.type.escapedName
    const pass = method.parameters
      .map(
        (p, i) =>
          `${p.name}: ${wrapSwiftType(p.type).toSwift(valueSwift(p, i))}`
      )
      .join(', ')
    const expression =
      registration === 'Method'
        ? `${throwing ? 'try ' : ''}__implementation.${method.name}(${pass})`
        : registration === 'Getter'
          ? `__implementation.${call}`
          : `__implementation.${call} = ${wrapSwiftType(method.parameters[0]!.type).toSwift(valueSwift(method.parameters[0]!, 0))}`
    let body =
      method.returnType.kind === 'void'
        ? expression
        : `let value = ${expression}
__outResult.assumingMemoryBound(to: ${result.getCode('swift')}.self).initialize(to: ${result.fromSwift('value')})`
    body += '\nreturn .init()'
    if (throwing)
      body = `do {\n  ${indent(body, '  ')}\n} catch {\n  return error.toCpp()\n}`
    swift.push(
      `public final func ${method.name}(${paramsSwift.join(', ')}) -> std.exception_ptr {\n  ${indent(body, '  ')}\n}`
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

@_expose(Cxx)
open class ${name.HybridTSpecCxx}${hasBase ? `: ${bases[0]!.name.HybridTSpecCxx}` : ''} {
  public typealias bridge = ${spec.config.getSwiftBridgeNamespace('swift')}

  /** Holds the Swift implementation of this Hybrid Object. */
  private let __implementation: any ${name.HybridTSpec}

  /** Caches the C++ wrapper without keeping it alive. */
  private var __cxxPart: bridge.${bridge.weak} = .init()

  public init(_ implementation: any ${name.HybridTSpec}) {
    self.__implementation = implementation
    ${hasBase ? 'super.init(implementation)' : ''}
  }

  public func get${name.HybridTSpec}() -> any ${name.HybridTSpec} {
    return __implementation
  }

  // toUnsafe/fromUnsafe transfer one retained reference across the boundary.
  public ${hasBase ? 'override ' : ''}func toUnsafe() -> UnsafeMutableRawPointer {
    return Unmanaged.passRetained(self).toOpaque()
  }
  public ${hasBase ? 'override ' : ''}class func fromUnsafe(pointer: UnsafeMutableRawPointer) -> ${name.HybridTSpecCxx} {
    return Unmanaged<${name.HybridTSpecCxx}>.fromOpaque(pointer).takeRetainedValue()
  }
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
   * Get the memory size of the Swift class and its allocations so the JS VM
   * can account for it when garbage collecting this Hybrid Object.
   */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}var memorySize: Int {
    return MemoryHelper.getSizeOf(__implementation) + __implementation.memorySize
  }

  /** Compares the Swift implementations for reference equality. */
  @inline(__always)
  public func equals(other: ${name.HybridTSpecCxx}) -> Bool {
    return __implementation === other.__implementation
  }

  /** Call dispose() on the Swift class. This may be called manually from JS. */
  @inline(__always)
  public ${hasBase ? 'override ' : ''}func dispose() {
    __implementation.dispose()
  }

  /** Call toString() on the Swift class. */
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
  const cppHeader = `
${createFileMetadataString(`${name.HybridTSpecSwift}.hpp`)}
#pragma once
#include "${name.HybridTSpec}.hpp"
${bases.map((b) => `#include "${b.name.HybridTSpecSwift}.hpp"`).join('\n')}
#include "${getUmbrellaHeaderName()}"

namespace ${namespace} {
class ${name.HybridTSpecSwift}: ${cppBases.join(', ')} {
public:
  explicit ${name.HybridTSpecSwift}(const ${module}::${name.HybridTSpecCxx}& swiftPart): ${ctors.join(', ')} {}
  ${module}::${name.HybridTSpecCxx}& getSwiftPart() noexcept { return _swiftPart; }
  size_t getExternalMemorySize() noexcept override { return _swiftPart.getMemorySize(); }
  bool equals(const std::shared_ptr<HybridObject>& other) override {
    auto value = std::dynamic_pointer_cast<${name.HybridTSpecSwift}>(other);
    return value && _swiftPart.equals(value->_swiftPart);
  }
  void dispose() override { _swiftPart.dispose(); }
  std::string toString() override;

  ${indent(declarations.join('\n'), '  ')}

protected:
  void loadHybridMethods() override;
private:
  ${module}::${name.HybridTSpecCxx} _swiftPart;
};
}
`
  const cppCode = `
${createFileMetadataString(`${name.HybridTSpecSwift}.cpp`)}
#include "${name.HybridTSpecSwift}.hpp"
#include <NitroModulesSwiftBridge/SwiftConverter+String.hpp>

namespace ${namespace} {
std::string ${name.HybridTSpecSwift}::toString() {
  return SwiftConverter<std::string>::fromSwift(_swiftPart.toString());
}

${implementations.join('\n\n')}

void ${name.HybridTSpecSwift}::loadHybridMethods() {
  ${bases.map((b) => `${b.name.HybridTSpecSwift}::loadHybridMethods();`).join('\n  ')}
  ${name.HybridTSpec}::loadHybridMethods();
  registerHybrids(this, [](Prototype& prototype) {
    ${indent(registrations.join('\n'), '    ')}
  });
}
}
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
