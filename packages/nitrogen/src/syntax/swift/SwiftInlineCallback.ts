import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import { getImportsCode } from '../getImportCode.js'
import type { SourceFile } from '../SourceFile.js'
import { getSwiftImports } from './getSwiftImports.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'

export function createSwiftInlineCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const name = type.specializationName
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftArguments = type.parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (type.parameters.length === 1) argument = 'arguments'
    return { parameter, argument: parameter.fromSwift(argument) }
  })
  const argumentsCode = [
    'self',
    ...swiftArguments.map(({ parameter, argument }) => {
      if (parameter.canImportFromCpp) return argument
      return parameter.escapedName
    }),
  ]
  const cppToSwiftErrorCode = `
if __result.hasError() {
  throw RuntimeError.from(cppError: __result.error())
}
`.trim()
  let swiftCallBody: string
  if (type.needsResultPointer) {
    const resultType = type.returnType.getCode('swift', { context: 'type-argument' })
    argumentsCode.push('result.baseAddress!')
    const swiftResult = type.returnType.toSwift('value')
    swiftCallBody = `
return try withUnsafeTemporaryAllocation(of: ${resultType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${resultType}>) -> Return in
  let __result = bridge.call_${name}(${argumentsCode.join(', ')})
  ${indent(cppToSwiftErrorCode, '  ')}
  let value = result.baseAddress!.move()
  return ${swiftResult}
}
`.trim()
  } else {
    let swiftReturnCode = ''
    if (type.returnType.kind !== 'void') {
      const swiftResult = type.returnType.toSwift('__result.copyValue()')
      swiftReturnCode = `
return ${swiftResult}
`.trim()
    }
    swiftCallBody = `
let __result = bridge.call_${name}(${argumentsCode.join(', ')})
${cppToSwiftErrorCode}
${swiftReturnCode}
`.trim()
  }
  const reversedSwiftArguments = swiftArguments.toReversed()
  for (const { parameter, argument } of reversedSwiftArguments) {
    if (parameter.canImportFromCpp) continue
    const swiftParameterType = parameter.getCode('swift', { context: 'type-argument' })
    swiftCallBody = `
return try withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${swiftParameterType}>) -> Return in
  ${indent(swiftCallBody, '  ')}
}
`.trim()
  }
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift', { context: 'type-argument' })
  )
  const swiftReturnType = type.type.returnType.getCode('swift', { context: 'return' })
  const publicSwiftTypes = [type.type]
  const wrappedSwiftTypes = [
    type.returnType,
    ...type.parameters,
    type.syncResult,
  ]
  const swiftImports = getImportsCode([
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'public' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
    {
      language: 'swift',
      name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
      access: 'public',
    },
    ...getSwiftImports(publicSwiftTypes, 'public'),
    ...getSwiftImports(wrappedSwiftTypes, 'internal'),
  ])
  const swiftCode = `
${createFileMetadataString(`${name}.swift`)}

${swiftImports}

public typealias ${name} = ${namespace}.${name}

extension ${name}: InlineCallback {
  public typealias Arguments = (${swiftParameterTypes.join(', ')})
  public typealias Return = ${swiftReturnType}
  public typealias Escaped = ${type.escapedType.specializationName}
  private typealias bridge = ${namespace}

  public func callAsFunction(_ arguments: Arguments) throws -> Return {
    ${indent(swiftCallBody, '    ')}
  }
}
`.trim()
  return [
    {
      name: `${name}.swift`,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
      content: swiftCode,
    },
  ]
}
