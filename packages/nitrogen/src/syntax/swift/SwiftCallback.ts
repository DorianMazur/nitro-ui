import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  // Passing self through an imported C++ adapter inside a pointer closure
  // consumes it in Swift's ownership model. Direct C++ calls can borrow self.
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift')
  )
  const swiftReturnType = type.type.returnType.getCode('swift')
  const swiftBridgedReturnType = type.returnType.getCode('swift')
  const isVoid = type.returnType.kind === 'void'
  const resultPointer = type.resultPointer
  const needsResultPointer = resultPointer != null
  const needsAdapter = type.needsAdapter
  const swiftArguments = type.parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (type.parameters.length === 1) argument = 'arguments'
    return { parameter, pointer: type.parameterPointers[index], argument }
  })
  let callSyncBody: string
  let callAsyncBody: string
  let callAndForgetBody: string
  let initializerBody: string
  if (!needsAdapter) {
    // Swift can call the C++ specialization directly.
    const swiftCallArguments = swiftArguments
      .map(({ parameter, argument }) => parameter.fromSwift(argument))
      .join(', ')
    const callSync = `__callSync(${swiftCallArguments})`
    callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    callAsyncBody = `return __callAsync(${swiftCallArguments})`
    callAndForgetBody = `__callAndForget(${swiftCallArguments})`

    const closureParameterDeclarations = type.parameters.map(
      (parameter) => `${parameter.escapedName}: ${parameter.getCode('swift')}`
    )
    const closureArguments = type.parameters.map((parameter) =>
      parameter.toSwift(`${parameter.escapedName}`)
    )
    const closureInvocation = `closure(${closureArguments.join(', ')})`
    let closureBody = type.returnType.fromSwift(closureInvocation)
    if (!isVoid) closureBody = `return ${closureBody}`
    initializerBody = `
self = Self.make(.init { (${closureParameterDeclarations.join(', ')}) -> ${swiftBridgedReturnType} in
  ${indent(closureBody, '  ')}
})
`.trim()
  } else {
    // Swift-native values cross the C++ adapter signatures through borrowed pointers.
    const swiftAdapterArguments = [
      'self',
      ...swiftArguments.map(({ parameter, pointer, argument }) => {
        if (pointer == null) return parameter.fromSwift(argument)
        return `${parameter.escapedName}`
      }),
    ]

    if (resultPointer != null) {
      callSyncBody = `return ${resultPointer.withStorage(
        'result',
        'Return',
        (pointer) => {
          const callSyncArguments = [...swiftAdapterArguments, pointer]
          return `bridge.callSync_${swiftClassName}(${callSyncArguments.join(', ')})`
        }
      )}`
    } else {
      const callSync = `bridge.callSync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
      callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    }

    callAsyncBody = `return bridge.callAsync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
    callAndForgetBody = `bridge.callAndForget_${swiftClassName}(${swiftAdapterArguments.join(', ')})`

    // Each pointer borrows its argument for this invocation only.
    for (const {
      parameter,
      pointer,
      argument,
    } of swiftArguments.toReversed()) {
      if (pointer == null) continue
      callSyncBody = `return ${pointer.withPointer(argument, parameter.escapedName, 'Return', callSyncBody)}`
      callAsyncBody = `return ${pointer.withPointer(argument, parameter.escapedName, 'AsyncResult', callAsyncBody)}`
      callAndForgetBody = `return ${pointer.withPointer(argument, parameter.escapedName, 'Void', callAndForgetBody)}`
    }

    const swiftClosureArguments = type.parameters.map(
      (p, i) =>
        type.parameterPointers[i]?.toSwift(`${p.escapedName}!`) ??
        p.toSwift(p.escapedName)
    )
    const swiftClosureParameterDeclarations = type.parameters.map((p, i) => {
      const pointer = type.parameterPointers[i]
      return `${p.escapedName}: ${pointer != null ? `${pointer.getCode('swift')}?` : p.getCode('swift')}`
    })
    const swiftClosureReturnType = needsResultPointer
      ? 'Void'
      : swiftBridgedReturnType
    if (resultPointer != null)
      swiftClosureParameterDeclarations.unshift(
        `result: ${resultPointer.getCode('swift')}?`
      )
    const swiftClosureInvocation = `closure(${swiftClosureArguments.join(', ')})`
    let swiftClosureBody = type.returnType.fromSwift(swiftClosureInvocation)
    if (resultPointer != null) {
      swiftClosureBody = `
let value = ${swiftClosureBody}
${resultPointer.initialize('result!', 'value', 'swift')}
`.trim()
    } else if (!isVoid) {
      swiftClosureBody = `return ${swiftClosureBody}`
    }
    initializerBody = `
self = bridge.create_${swiftClassName}(.init { (${swiftClosureParameterDeclarations.join(', ')}) -> ${swiftClosureReturnType} in
  ${indent(swiftClosureBody, '  ')}
})
`.trim()
  }

  const swiftClosureParameterNames = type.parameters.map(
    (parameter) => `${parameter.escapedName}`
  )
  const swiftClosureParameterDeclarations = type.type.parameters.map(
    (parameter, index) => `param${index}: ${parameter.getCode('swift')}`
  )
  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Callback {
  public typealias Arguments = (${swiftParameterTypes.join(', ')})
  public typealias Return = ${swiftReturnType}
  public typealias AsyncResult = ${type.asyncResult.getCode('swift')}
  private typealias bridge = ${bridgeNamespace}

  public ${needsAdapter ? '' : 'borrowing '}func callSync(_ arguments: Arguments) -> Return {
    ${indent(callSyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(callAsyncBody, '    ')}
  }
  public ${needsAdapter ? '' : 'borrowing '}func callAndForget(_ arguments: Arguments) {
    ${indent(callAndForgetBody, '    ')}
  }
  public init(_ closure: @escaping (${swiftParameterTypes.join(', ')}) -> Return) {
    ${indent(initializerBody, '    ')}
  }
}

extension Callback<(${swiftParameterTypes.join(', ')}), ${swiftReturnType}> {
  func toCpp() -> ${swiftClassName} {
    if let value = self as? ${swiftClassName} {
      return value
    }
    return ${swiftClassName} { (${swiftClosureParameterDeclarations.join(', ')}) -> ${swiftReturnType} in
      self.callSync((${swiftClosureParameterNames.join(', ')}))
    }
  }
}
`.trim()
  const sourceFiles: SourceFile[] = [
    {
      name: `${swiftClassName}.swift`,
      content: swiftCode,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
  ]

  return sourceFiles
}
