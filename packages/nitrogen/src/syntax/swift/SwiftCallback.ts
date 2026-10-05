import { withSwiftArguments } from './SwiftArguments.js'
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
  const needsAdapter = type.needsAdapter
  const swiftArguments = type.parameters.map((parameter, index) => ({
    type: parameter.type,
    name: parameter.escapedName,
    value: type.parameters.length === 1 ? 'arguments' : `arguments.${index}`,
  }))
  const call = (name: string, args: string[]): string => {
    if (needsAdapter)
      return `bridge.${name}_${swiftClassName}(${['self', ...args].join(', ')})`
    return `__${name}(${args.join(', ')})`
  }
  const callSyncBody = withSwiftArguments(swiftArguments, 'Return', (args) =>
    type.returnType.callSwift('Return', (extra) =>
      call('callSync', [...args, ...extra])
    )
  )
  const callAsyncBody = withSwiftArguments(
    swiftArguments,
    'AsyncResult',
    (args) => `return ${call('callAsync', args)}`
  )
  const callAndForgetBody = withSwiftArguments(swiftArguments, 'Void', (args) =>
    call('callAndForget', args)
  )

  // Swift drops nullability annotations inside std::function specializations.
  const closureParameters = [
    ...type.returnType.getExtraParameters('swift', 'result', true),
    ...type.parameters.map((p) =>
      p.type.getParameterCode('swift', p.escapedName, true)
    ),
  ]
  const closureArguments = type.parameters.map((p) =>
    p.type.toSwift(p.escapedName, true)
  )
  const closureBody = type.returnType.returnSwift(
    `closure(${closureArguments.join(', ')})`,
    'result!'
  )
  const factory = needsAdapter ? `bridge.create_${swiftClassName}` : 'Self.make'
  const initializerBody = `
self = ${factory}(.init { (${closureParameters.join(', ')}) -> ${type.returnType.returnType.getCode('swift')} in
  ${indent(closureBody, '  ')}
})
`.trim()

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
