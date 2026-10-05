import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { Method } from '../Method.js'
import { Parameter } from '../Parameter.js'
import { SwiftResultType } from './types/SwiftResultType.js'
import { SwiftRetainedPointerType } from './types/SwiftRetainedPointerType.js'
import { SwiftBorrowedPointerType } from './types/SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './types/SwiftOutPointerType.js'
import { SwiftCallType } from './types/SwiftCallType.js'
import { NamedWrappingType } from '../types/NamedWrappingType.js'
import { withCppArguments } from './SwiftArguments.js'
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
  const valueType = wrapSwiftType(method.returnType)
  let returnType: SwiftCallType
  if (isThrowing && valueType.isReferenceType) {
    returnType = new SwiftRetainedPointerType(valueType)
  } else if (
    !valueType.canExportToCpp ||
    (isThrowing && !valueType.canImportFromCpp)
  ) {
    // Result<T> cannot be imported while a Swift-native T is incomplete.
    returnType = new SwiftOutPointerType(valueType)
  } else {
    returnType = new SwiftCallType(valueType)
  }
  const parameters = method.parameters.map((p) => {
    const value = wrapSwiftType(p.type)
    const type = value.canExportToCpp
      ? new SwiftCallType(value)
      : new SwiftBorrowedPointerType(value)
    return new NamedWrappingType(p.name, type)
  })
  const swiftSpecializedMethod = new Method(
    `${method.name}_Swift`,
    returnType.valueType,
    parameters.map((p) => new Parameter(p.name, p.type.valueType))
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
  const hasScopedArguments = parameters.some((p) => p.type.needsScope)
  const wrapsResult =
    isThrowing || returnType.needsAdapter || hasScopedArguments
  const resultType = new SwiftResultType(returnType.returnType)
  const cppResultAlias = resultType.specializationName
  if (wrapsResult)
    addKnownType(
      `swift-result:${resultType.getCode('c++')}`,
      resultType,
      'swift'
    )
  const cppResultType = `Result<${returnType.cppResultType.getCode('c++')}>`
  const cppMethodBody = withCppArguments(
    parameters.map((p) => ({
      type: p.type,
      name: `__${p.escapedName}Pointer`,
      value: p.escapedName,
    })),
    (args) => {
      const invocation = returnType.callCpp(
        (extra) =>
          `_swiftPart.${method.name}(${[...args, ...extra].join(', ')})`
      )
      if (hasScopedArguments) return `__result.emplace(${invocation});`
      if (wrapsResult) return `auto __result = ${invocation};`
      return `return ${invocation};`
    },
    `__result.emplace(${cppResultType}::withError(std::current_exception()));`
  )
  let body = cppMethodBody
  const resultAccess = hasScopedArguments ? '__result->' : '__result.'
  if (hasScopedArguments) {
    body = `
std::optional<${cppResultType}> __result;
${body}
`.trim()
  }
  if (wrapsResult) {
    body = `
${body}
if (${resultAccess}hasError()) [[unlikely]] {
  std::rethrow_exception(${resultAccess}error());
}
`.trim()
    if (!returnsVoid) {
      body = `
${body}
return ${returnType.toCpp(`std::move(${resultAccess}value())`)};
`.trim()
    }
  }
  cppMethodImplementations.push(
    swiftSpecializedMethod.getCode(
      'c++',
      { classDefinitionName: hybridObjectNames.HybridTSpecSwift },
      body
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

  const swiftParameterDeclarations = [
    ...parameters.map((p) => p.type.getParameterCode('swift', p.escapedName)),
    ...returnType.getExtraParameters('swift', '__outResult'),
  ]
  const swiftArguments = parameters.map((p) => p.type.toSwift(p.escapedName))
  const namedSwiftArguments = parameters
    .map((p, index) => `${p.name}: ${swiftArguments[index]}`)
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
  const swiftReturnType = wrapsResult
    ? `bridge.${cppResultAlias}`
    : returnType.returnType.getCode('swift')
  let swiftMethodBody = returnType.returnSwift(
    swiftInvocation,
    '__outResult',
    wrapsResult ? `bridge.${cppResultAlias}` : undefined
  )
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
