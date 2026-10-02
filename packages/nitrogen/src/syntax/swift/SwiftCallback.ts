import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { fromSwift, toSwift } from './SwiftType.js'
import { isSwiftTypeSupported, wrapSwiftType } from './wrapSwiftType.js'
import { SwiftCallbackType } from './types/SwiftCallbackType.js'

/** Each pointer borrows a concrete Swift value for this invocation only. */
export function withSwiftPointers(
  values: string[],
  body: (pointers: string[]) => string
): string {
  let code = body(values.map((_, i) => `__p${i}`))
  for (let i = values.length - 1; i >= 0; i--) {
    code = `return withUnsafePointer(to: ${values[i]}) { __p${i} in\n  ${indent(code, '  ')}\n}`
  }
  return code
}

export function createSwiftCallbackBridge(original: CallbackType): SourceFile {
  const type = wrapSwiftType(original) as SwiftCallbackType
  const name = type.specializationName
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const args = original.parameters.map((p) => p.getCode('swift'))
  const result = original.returnType.getCode('swift')
  const transport = type.returnType.getCode('swift')
  const promise = wrapSwiftType(new PromiseType(original.returnType))
  const values = type.parameters.map((p, i) =>
    fromSwift(p, args.length === 1 ? 'arguments' : `arguments.${i}`)
  )
  const unsupported = !isSwiftTypeSupported(original)
  const failure =
    'fatalError("This callback signature is not yet supported by Swift interop")'
  const sync = unsupported
    ? failure
    : withSwiftPointers(values, (pointers) => {
        const params = ['self', ...pointers]
        if (type.returnType.kind === 'void')
          return `bridge.callSync_${name}(${[...params, 'nil'].join(', ')})`
        return `return withUnsafeTemporaryAllocation(of: ${transport}.self, capacity: 1) { result in
  bridge.callSync_${name}(${[...params, 'result.baseAddress!'].join(', ')})
  let value = result.baseAddress!.move()
  return ${toSwift(type.returnType, 'value')}
}`
      })
  const async = unsupported
    ? failure
    : withSwiftPointers(
        values,
        (pointers) =>
          `return bridge.callAsync_${name}(${['self', ...pointers].join(', ')})`
      )
  const forget = unsupported
    ? failure
    : withSwiftPointers(
        values,
        (pointers) =>
          `bridge.callAndForget_${name}(${['self', ...pointers].join(', ')})`
      )
  const closureArgs = type.parameters.map((p, i) =>
    toSwift(p, `arg${i}!.load(as: ${p.getCode('swift')}.self)`)
  )
  const call = `closure(${closureArgs.join(', ')})`
  const closureBody =
    type.returnType.kind === 'void'
      ? call
      : `let value = ${fromSwift(type.returnType, call)}
result!.assumingMemoryBound(to: ${transport}.self).initialize(to: value)`
  const init = unsupported
    ? failure
    : `self = bridge.create_${name}(.init { ${['result', ...args.map((_, i) => `arg${i}`)].join(', ')} in
  ${indent(closureBody, '  ')}
})`
  return {
    name: `${name}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${name}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx

public typealias ${name} = ${namespace}.${name}

extension ${name}: Callback {
  public typealias Arguments = (${args.join(', ')})
  public typealias Return = ${result}
  public typealias AsyncResult = ${promise.getCode('swift')}
  private typealias bridge = ${namespace}

  public func callSync(_ arguments: Arguments) -> Return {
    ${indent(sync, '    ')}
  }
  public func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(async, '    ')}
  }
  public func callAndForget(_ arguments: Arguments) {
    ${indent(forget, '    ')}
  }
  public init(_ closure: @escaping (${args.join(', ')}) -> Return) {
    ${indent(init, '    ')}
  }
}

extension Callback<(${args.join(', ')}), ${result}> {
  func toCpp() -> ${name} {
    if let value = self as? ${name} { return value }
    return ${name} { ${args.map((_, i) => `arg${i}`).join(', ')} ${args.length ? 'in' : ''}
      self.callSync((${args.map((_, i) => `arg${i}`).join(', ')}))
    }
  }
}
`,
  }
}
