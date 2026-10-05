import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import { SwiftRetainedPointerType } from './types/SwiftRetainedPointerType.js'
import { SwiftBorrowedPointerType } from './types/SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './types/SwiftOutPointerType.js'
import { SwiftVoidType } from './types/SwiftVoidType.js'
import { addKnownType } from '../createType.js'
import { wrapSwiftType } from './wrapSwiftType.js'

export function createSwiftHybridMethod(
  spec: HybridObjectSpec,
  method: Method,
  memberName: string,
  registrationKind: 'method' | 'getter' | 'setter',
  isThrowing: boolean
) {
  const hybridObjectNames = getHybridObjectName(spec.name)
  const swiftResultType = wrapSwiftType(method.returnType)
  const swiftParameterTypes = method.parameters.map((p) =>
    wrapSwiftType(p.type)
  )
  const swiftParameters = method.parameters.map(
    (p, index) => new Parameter(p.name, swiftParameterTypes[index]!)
  )
  const swiftSpecializedMethod = new Method(
    `${method.name}_Swift`,
    swiftResultType,
    swiftParameters
  )
  const cppHeaderDeclarations = [
    method.getCode('c++', { override: true }),
    swiftSpecializedMethod.getCode('c++'),
  ]
  // Non-throwing Swift accessors can still require throwing C++ conversion code.
  const cppMethodImplementations = [
    method.getCode(
      'c++',
      { classDefinitionName: hybridObjectNames.HybridTSpecSwift },
      `throw std::runtime_error("${spec.name}.${method.name}: direct C++ to Swift conversion is not yet implemented");`
    ),
  ]
  const returnsVoid = method.returnType.kind === 'void'
  const parameterPointers = swiftParameterTypes.map((type) =>
    type.canExportToCpp ? undefined : new SwiftBorrowedPointerType(type)
  )
  // A class reference can cross the result boundary as an owned opaque pointer.
  const retainedResult =
    isThrowing && swiftResultType.isReferenceType
      ? new SwiftRetainedPointerType(swiftResultType)
      : undefined
  // Swift cannot import Result<T> while a Swift-native T is incomplete.
  // Return Result<void> alongside its value buffer; Core constructs Result<T>.
  const resultPointer =
    !swiftResultType.canExportToCpp ||
    (isThrowing &&
      !swiftResultType.canImportFromCpp &&
      retainedResult == null)
      ? new SwiftOutPointerType(swiftResultType)
      : undefined
  const wrapsResult =
    isThrowing ||
    resultPointer != null ||
    parameterPointers.some((p) => p != null)
  const resultType = new SwiftResultType(
    retainedResult ??
      (resultPointer != null ? new SwiftVoidType() : swiftResultType)
  )
  const cppResultAlias = resultType.specializationName
  if (wrapsResult)
    addKnownType(
      `swift-result:${resultType.getCode('c++')}`,
      resultType,
      'swift'
    )
  const cppArguments = method.parameters.map((p, i) =>
    parameterPointers[i]
      ? `__${p.type.escapedName}Pointer`
      : p.type.escapedName
  )
  if (resultPointer) cppArguments.push('__outResult')
  let cppSwiftInvocation = `_swiftPart.${method.name}(${cppArguments.join(', ')})`
  if (resultPointer) {
    cppSwiftInvocation = `
withSwiftResult<${swiftResultType.getCode('c++')}>([&](void* __outResult) {
  return ${cppSwiftInvocation};
})
`.trim()
  }
  let cppMethodBody: string
  let cppResultAccess = '__result.'
  if (parameterPointers.some((p) => p != null)) {
    const cppResultType = retainedResult
      ? resultType.getCode('c++')
      : `Result<${swiftResultType.getCode('c++')}>`
    let cppBorrowedInvocation = `__result.emplace(${cppSwiftInvocation});`
    const borrowedParameters = method.parameters.map((parameter, index) => ({
      parameter,
      pointer: parameterPointers[index],
    }))
    for (const { parameter, pointer } of borrowedParameters.toReversed()) {
      if (pointer != null) {
        // Do not unwind C++ exceptions through Swift's borrowed pointer scopes.
        const consumer = `
[&](${pointer.getCode('c++')} __${parameter.type.escapedName}Pointer) {
  try {
    ${indent(cppBorrowedInvocation, '    ')}
  } catch (...) {
    __result.emplace(${cppResultType}::withError(std::current_exception()));
  }
}
`.trim()
        cppBorrowedInvocation = `${pointer.withCppPointer(parameter.type.escapedName, consumer)};`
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
    if (retainedResult) {
      cppMethodBody = `
${cppMethodBody}
return ${retainedResult.takeRetained(`${cppResultAccess}value()`, 'c++')};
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
  const registrationMethod = {
    method: 'registerHybridMethod',
    getter: 'registerHybridGetter',
    setter: 'registerHybridSetter',
  }[registrationKind]
  const registrationName =
    registrationKind === 'method' ? method.name : memberName
  const cppMethodRegistrations = [
    `prototype.${registrationMethod}("${registrationName}", &${hybridObjectNames.HybridTSpecSwift}::${swiftSpecializedMethod.name});`,
  ]

  const swiftParameterDeclarations = swiftParameters.map((p, i) => {
    const pointer = parameterPointers[i]
    return pointer != null
      ? `${p.type.escapedName}: ${pointer.getCode('swift')}`
      : p.getCode('swift')
  })
  if (resultPointer != null) {
    swiftParameterDeclarations.push(
      `__outResult: ${resultPointer.getCode('swift')}`
    )
  }
  const swiftArguments = method.parameters.map((parameter, index) => {
    const pointer = parameterPointers[index]
    return pointer != null
      ? pointer.toSwift(parameter.type.escapedName)
      : swiftParameterTypes[index]!.toSwift(parameter.type.escapedName)
  })
  const namedSwiftArguments = method.parameters
    .map((parameter, index) => `${parameter.name}: ${swiftArguments[index]}`)
    .join(', ')
  let swiftInvocation: string
  switch (registrationKind) {
    case 'method': {
      const prefix = isThrowing ? 'try ' : ''
      swiftInvocation = `${prefix}__implementation.${method.name}(${namedSwiftArguments})`
      break
    }
    case 'getter':
      swiftInvocation = `__implementation.${memberName}`
      break
    case 'setter':
      swiftInvocation = `__implementation.${memberName} = ${swiftArguments[0]!}`
      break
  }
  let swiftMethodBody = swiftInvocation
  let swiftReturnType = swiftResultType.getCode('swift')
  if (!returnsVoid) {
    const swiftConvertedResult = (
      retainedResult ?? swiftResultType
    ).fromSwift('value')
    swiftMethodBody = `let value = ${swiftInvocation}`
    if (resultPointer) {
      swiftMethodBody = `
${swiftMethodBody}
${resultPointer.initialize('__outResult', swiftConvertedResult, 'swift')}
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
    if (returnsVoid || resultPointer) {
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
  const swiftMethodImplementations = [
    `
public final func ${method.name}(${swiftParameterDeclarations.join(', ')}) -> ${swiftReturnType} {
  ${indent(swiftMethodBody, '  ')}
}
`.trim(),
  ]
  return {
    cppHeaderDeclarations,
    cppMethodImplementations,
    swiftMethodImplementations,
    cppMethodRegistrations,
  }
}
