import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { escapeCppName } from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import type { SwiftTypeImports } from './types/SwiftType.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import type { Type } from '../types/Type.js'

// Swift cannot export signatures that refer to AnyJSON from another Swift module.
function needsOpaqueSignature(type: Type): boolean {
  return (
    !wrapSwiftType(type).canImportFromCpp &&
    getReferencedTypes(type).some((t) => t.kind === 'any-json')
  )
}

export function createSwiftHybridMethod(
  spec: HybridObjectSpec,
  method: Method,
  memberName: string,
  registrationKind: 'Method' | 'Getter' | 'Setter',
  isThrowing: boolean
) {
  const hybridObjectNames = getHybridObjectName(spec.name)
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
  return { cppHeaderDeclarations, cppMethodImplementations, swiftMethodImplementations,
    cppMethodRegistrations, cppResultAliases, cppResultImports }
}
