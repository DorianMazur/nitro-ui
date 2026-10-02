import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { createSwiftInteropFiles } from './SwiftInteropFiles.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'

/** Each pointer borrows a concrete Swift value for this invocation only. */
function withSwiftPointers(
  values: string[],
  body: (pointers: string[]) => string
): string {
  let code = body(values.map((_, i) => `__p${i}`))
  for (let i = values.length - 1; i >= 0; i--) {
    code = `return withUnsafePointer(to: ${values[i]}) { __p${i} in\n  ${indent(code, '  ')}\n}`
  }
  return code
}

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SourceFile[] {
  const name = type.specializationName
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const args = type.type.parameters.map((p) => p.getCode('swift'))
  const result = type.type.returnType.getCode('swift')
  const transport = type.returnType.getCode('swift')
  const cppResult = type.returnType.getCode('c++')
  const isVoid = type.returnType.kind === 'void'
  const needsResultPointer = !type.returnType.canImportFromCpp
  const needsAdapter =
    needsResultPointer || type.parameters.some((p) => !p.canImportFromCpp)
  const values = type.parameters.map((p, i) => {
    let value = `arguments.${i}`
    if (args.length === 1) value = 'arguments'
    return p.fromSwift(value)
  })
  const declarations = [`using ${name} = ${type.getCode('c++')};`]
  const implementations: string[] = []

  function addHelper(signature: string, body: string) {
    declarations.push(`${signature};`)
    implementations.push(`${signature} {\n  ${indent(body, '  ')}\n}`)
  }

  function callAdapter(body: (parameters: string[]) => string): string {
    const borrowed = values.filter(
      (_, i) => !type.parameters[i]!.canImportFromCpp
    )
    return withSwiftPointers(borrowed, (pointers) => {
      let index = 0
      const parameters = values.map((value, i) => {
        if (type.parameters[i]!.canImportFromCpp) return value
        return pointers[index++]!
      })
      return body(['self', ...parameters])
    })
  }

  let sync: string
  let async: string
  let forget: string
  let initializer: string
  if (!needsAdapter) {
    const call = `__callSync(${values.join(', ')})`
    sync = `return ${type.returnType.toSwift(call)}`
    async = `return __callAsync(${values.join(', ')})`
    forget = `__callAndForget(${values.join(', ')})`
    const parameters = type.parameters.map((_, i) => `arg${i}`)
    const argumentsSwift = type.parameters.map((p, i) =>
      p.toSwift(parameters[i]!)
    )
    const invoke = `closure(${argumentsSwift.join(', ')})`
    let body = type.returnType.fromSwift(invoke)
    if (!isVoid) body = `return ${body}`
    let capture = ''
    if (parameters.length > 0) capture = `${parameters.join(', ')} in`
    initializer = `self = Self.make(.init { ${capture}\n  ${indent(body, '  ')}\n})`
  } else {
    const cppArgs = type.parameters.map((p, i) => {
      const cpp = p.getCode('c++')
      if (p.canBePassedByReference) return `const ${cpp}& arg${i}`
      return `${cpp} arg${i}`
    })
    const adapterArgs = type.parameters.map((p, i) => {
      if (p.canImportFromCpp) return cppArgs[i]!
      return `const void* NON_NULL arg${i}`
    })
    const cppValues = type.parameters
      .map((p, i) => {
        if (p.canImportFromCpp) return `arg${i}`
        return `NitroModulesAppleSwift::copySwiftValue<${p.getCode('c++')}>(arg${i})`
      })
      .join(', ')
    const params = [`const ${name}& callback`, ...adapterArgs]
    if (needsResultPointer) {
      addHelper(
        `void callSync_${name}(${[...params, 'void* NON_NULL result'].join(', ')})`,
        `NitroModulesAppleSwift::initializeSwiftValue(result, callback.callSync(${cppValues}));`
      )
      sync = callAdapter(
        (
          parameters
        ) => `return withUnsafeTemporaryAllocation(of: ${transport}.self, capacity: 1) { result in
  bridge.callSync_${name}(${[...parameters, 'result.baseAddress!'].join(', ')})
  let value = result.baseAddress!.move()
  return ${type.returnType.toSwift('value')}
}`
      )
    } else {
      addHelper(
        `${cppResult} callSync_${name}(${params.join(', ')})`,
        `return callback.callSync(${cppValues});`
      )
      sync = callAdapter((parameters) => {
        const call = `bridge.callSync_${name}(${parameters.join(', ')})`
        return `return ${type.returnType.toSwift(call)}`
      })
    }
    addHelper(
      `Promise<${cppResult}> callAsync_${name}(${params.join(', ')})`,
      `return callback.callAsync(${cppValues});`
    )
    addHelper(
      `void callAndForget_${name}(${params.join(', ')})`,
      `callback.callAndForget(${cppValues});`
    )
    async = callAdapter(
      (parameters) =>
        `return bridge.callAsync_${name}(${parameters.join(', ')})`
    )
    forget = callAdapter(
      (parameters) => `bridge.callAndForget_${name}(${parameters.join(', ')})`
    )

    const closureParameters: string[] = []
    const closureCppArgs: string[] = []
    const closureSwiftArgs: string[] = []
    const closureNames: string[] = []
    const borrowedArgs: number[] = []
    let closureResult = cppResult
    if (needsResultPointer) {
      closureResult = 'void'
      closureParameters.push('void* NON_NULL')
      closureCppArgs.push('result')
      closureNames.push('result')
    }
    for (let i = 0; i < type.parameters.length; i++) {
      const parameter = type.parameters[i]!
      closureParameters.push(adapterArgs[i]!)
      closureNames.push(`arg${i}`)
      if (parameter.canImportFromCpp) {
        closureCppArgs.push(`arg${i}`)
        closureSwiftArgs.push(parameter.toSwift(`arg${i}`))
      } else {
        borrowedArgs.push(i)
        closureCppArgs.push(`pointer${i}`)
        // Swift drops nullability from std::function template parameters.
        closureSwiftArgs.push(
          parameter.toSwift(
            `arg${i}!.load(as: ${parameter.getCode('swift')}.self)`
          )
        )
      }
    }
    const invoke = `closure(${closureCppArgs.join(', ')})`
    let factoryBody = `${invoke};`
    if (!isVoid && !needsResultPointer)
      factoryBody = `result.emplace(${invoke});`
    for (const i of borrowedArgs.toReversed()) {
      factoryBody = `NitroModulesAppleSwift::withSwiftValue(arg${i}, [&](const void* pointer${i}) {
  ${indent(factoryBody, '  ')}
});`
    }
    if (needsResultPointer) {
      factoryBody = `return NitroModulesAppleSwift::makeSwiftValue<${cppResult}>([&](void* result) {
  ${indent(factoryBody, '  ')}
});`
    } else if (!isVoid) {
      factoryBody = `std::optional<${cppResult}> result;
${factoryBody}
return std::move(result).value();`
    }
    const closureType = `std::function<${closureResult}(${closureParameters.join(', ')})>`
    addHelper(
      `${name} create_${name}(${closureType} closure)`,
      `return ${name}::make([closure = std::move(closure)](${cppArgs.join(', ')}) -> ${cppResult} {
  ${indent(factoryBody, '  ')}
});`
    )
    const swiftCall = `closure(${closureSwiftArgs.join(', ')})`
    let closureBody = type.returnType.fromSwift(swiftCall)
    if (needsResultPointer) {
      closureBody = `let value = ${closureBody}\nresult!.assumingMemoryBound(to: ${transport}.self).initialize(to: value)`
    } else if (!isVoid) {
      closureBody = `return ${closureBody}`
    }
    initializer = `self = bridge.create_${name}(.init { ${closureNames.join(', ')} in
  ${indent(closureBody, '  ')}
})`
  }

  const closureArgs = args.map((_, i) => `arg${i}`)
  let closureCapture = ''
  if (closureArgs.length > 0) closureCapture = `${closureArgs.join(', ')} in`
  const code = `
${createFileMetadataString(`${name}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx

public typealias ${name} = ${namespace}.${name}

extension ${name}: Callback {
  public typealias Arguments = (${args.join(', ')})
  public typealias Return = ${result}
  public typealias AsyncResult = ${type.asyncResult.getCode('swift')}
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
    ${indent(initializer, '    ')}
  }
}

extension Callback<(${args.join(', ')}), ${result}> {
  func toCpp() -> ${name} {
    if let value = self as? ${name} {
      return value
    }
    return ${name} { ${closureCapture}
      self.callSync((${closureArgs.join(', ')}))
    }
  }
}
`
  return [
    {
      name: `${name}.swift`,
      content: code,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
    },
    ...createSwiftInteropFiles(
      name,
      type.getRequiredImports('c++'),
      declarations,
      implementations
    ),
  ]
}
