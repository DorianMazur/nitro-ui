import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { FileWithReferencedTypes, } from '../SourceFile.js'
import type { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { SwiftCxxBridgedType } from './SwiftCxxBridgedType.js'

export function createSwiftCallbackBridge(
  callbackType: CallbackType
): FileWithReferencedTypes {
  const swiftClassName = callbackType.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  const requiredImports = callbackType
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  requiredImports.push('import NitroModulesAppleSwift')
  requiredImports.push('import CxxStdlib')
  requiredImports.push(`import ${NitroConfig.current.getIosModuleName()}AppleCxx`)
  const imports = requiredImports.filter(isNotDuplicate)
  const parameterTypes = callbackType.parameters.map((p) => p.getCode('swift'))
  const returnType = callbackType.returnType.getCode('swift')
  const closureType = `(${parameterTypes.join(', ')}) -> ${returnType}`

  const parametersBridged = callbackType.parameters.map((p) => ({
    escapedName: p.escapedName,
    bridged: new SwiftCxxBridgedType(p, false)
  }) as const)
  const returnBridged = new SwiftCxxBridgedType(callbackType.returnType, false)
  const needsSpecialHandling = parametersBridged.some((p) => p.bridged.needsSpecialHandling) || returnBridged.needsSpecialHandling
  const parametersDeclaration = parametersBridged.map((p) => `${p.escapedName}: ${p.bridged.getTypeCode('swift')}`)

  const parametersCppToSwift = parametersBridged
    .map((p) => p.bridged.parseFromCppToSwift(p.escapedName, 'swift'))
    .join(', ')

  function getInvocationAdapter(target: string): string {
    const call = `${target}(${parametersCppToSwift})`
    if (returnBridged.needsSpecialHandling) {
      return `
let __result = ${call}
return ${returnBridged.parseFromSwiftToCpp('__result', 'swift')}
`.trim()
    }
    return `return ${call}`
  }

  // Consume the initializer's owned closure while keeping adapter captures immutable.
  let closureCode: string
  if (needsSpecialHandling) {
    closureCode = `
{ [closure = consume closure] (${parametersDeclaration.join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
  ${indent(getInvocationAdapter('closure'), '  ')}
}
    `.trim()
  } else {
    closureCode = 'consume closure'
  }

  const swiftParamsToCpp = ['self']
  if (callbackType.parameters.length === 1) {
    const first = parametersBridged[0]!
    swiftParamsToCpp.push(first.bridged.parseFromSwiftToCpp('arguments', 'swift'))
  } else {
    swiftParamsToCpp.push(...parametersBridged.map((p, i) => p.bridged.parseFromSwiftToCpp(`arguments.${i}`, 'swift')))
  }

  let callSyncCode: string
  if (callbackType.returnType.kind === "void") {
    callSyncCode = `bridge.callSync_${swiftClassName}(${swiftParamsToCpp.join(', ')})`
  } else {
    const cppResultToSwift = returnBridged.parseFromCppToSwift('__result', 'swift')
    callSyncCode = `
let __result = bridge.callSync_${swiftClassName}(${swiftParamsToCpp.join(', ')})
return ${cppResultToSwift}
    `.trim()
  }
  const promise = new PromiseType(callbackType.returnType)
  const promiseBridged = new SwiftCxxBridgedType(promise)
  const cppResultToSwift = promiseBridged.parseFromCppToSwift('__result', 'swift')
  const callAsyncCode = `
let __result = bridge.callAsync_${swiftClassName}(${swiftParamsToCpp.join(', ')})
return ${cppResultToSwift}
  `.trim()
  const callAndForgetCode = `bridge.callAndForget_${swiftClassName}(${swiftParamsToCpp.join(', ')})`

  const makeCallbackFunc = needsSpecialHandling
    ? `bridge.create_${swiftClassName}`
    : `${swiftClassName}.make`


  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  private typealias bridge = ${bridgeNamespace}

  public func callSync(_ arguments: (${parameterTypes.join(', ')})) -> ${returnType} {
    ${indent(callSyncCode, '    ')}
  }

  public func callAndForget(_ arguments: (${parameterTypes.join(', ')})) {
    ${indent(callAndForgetCode, '    ')}
  }

  public func callAsync(_ arguments: (${parameterTypes.join(', ')})) -> some Promise<${returnType}> {
    ${indent(callAsyncCode, '    ')}
  }

  public init(_ closure: @escaping ${closureType}) {
    self = ${makeCallbackFunc}(.init(${indent(closureCode, '    ')}))
  }
}

extension Callback<(${parameterTypes.join(', ')}), ${returnType}> {
  private typealias bridge = ${bridgeNamespace}

  func toCpp() -> ${swiftClassName} {
    if let self = self as? ${swiftClassName} {
      return self
    } else {
      return ${makeCallbackFunc}(.init({ (${parametersDeclaration.join(', ')}) -> ${returnBridged.getTypeCode('swift')} in
        ${indent(getInvocationAdapter('self.callSync'), '        ')}
      }))
    }
  }
}
  `.trim()

  return {
    content: code,
    language: 'swift',
    name: `${swiftClassName}.swift`,
    platform: 'ios',
    subdirectory: ['swift'],
    referencedTypes: [new PromiseType(callbackType.returnType)]
  }
}
