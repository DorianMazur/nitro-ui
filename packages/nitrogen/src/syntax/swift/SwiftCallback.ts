import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftGeneratedFiles } from './SwiftCxxBridge.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import type { SwiftCallbackType } from './types/SwiftCallbackType.js'

export function createSwiftCallbackBridge(
  type: SwiftCallbackType
): SwiftGeneratedFiles {
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const swiftParameterTypes = type.type.parameters.map((parameter) =>
    parameter.getCode('swift')
  )
  const swiftReturnType = type.type.returnType.getCode('swift')
  const swiftBridgedReturnType = type.returnType.getCode('swift')
  const cppReturnType = type.returnType.getCode('c++')
  const isVoid = type.returnType.kind === 'void'
  const needsResultPointer = !type.returnType.canImportFromCpp
  const needsAdapter =
    needsResultPointer ||
    type.parameters.some((parameter) => !parameter.canImportFromCpp)
  const swiftArguments = type.parameters.map((parameter, index) => {
    let argument = `arguments.${index}`
    if (type.parameters.length === 1) argument = 'arguments'
    return { parameter, argument: parameter.fromSwift(argument) }
  })
  const cppHeaderDeclarations = [
    `using ${swiftClassName} = ${type.getCode('c++')};`,
  ]
  const cppImplementations: string[] = []

  let callSyncBody: string
  let callAsyncBody: string
  let callAndForgetBody: string
  let initializerBody: string
  if (!needsAdapter) {
    // Swift can call the C++ specialization directly.
    const swiftCallArguments = swiftArguments
      .map(({ argument }) => argument)
      .join(', ')
    const callSync = `__callSync(${swiftCallArguments})`
    callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    callAsyncBody = `return __callAsync(${swiftCallArguments})`
    callAndForgetBody = `__callAndForget(${swiftCallArguments})`

    const closureParameterDeclarations = type.parameters.map(
      (parameter) =>
        `${parameter.escapedName}_cxx: ${parameter.getCode('swift')}`
    )
    const closureArguments = type.parameters.map((parameter) =>
      parameter.toSwift(`${parameter.escapedName}_cxx`)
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
    const cppParameterDeclarations = type.parameters.map((parameter) => {
      const cppParameterType = parameter.getCode('c++')
      if (parameter.canBePassedByReference) {
        return `const ${cppParameterType}& ${parameter.escapedName}_cxx`
      }
      return `${cppParameterType} ${parameter.escapedName}_cxx`
    })
    const cppAdapterParameterDeclarations = type.parameters.map(
      (parameter, index) => {
        if (parameter.canImportFromCpp) return cppParameterDeclarations[index]!
        return `const void* NON_NULL ${parameter.escapedName}_pointer`
      }
    )
    const cppCallbackArguments = type.parameters.map((parameter) => {
      if (parameter.canImportFromCpp) return `${parameter.escapedName}_cxx`
      return `NitroModulesAppleSwift::copySwiftValue<${parameter.getCode('c++')}>(${parameter.escapedName}_pointer)`
    })
    const cppAdapterParameters = [
      `const ${swiftClassName}& callback`,
      ...cppAdapterParameterDeclarations,
    ]
    const swiftAdapterArguments = [
      'self',
      ...swiftArguments.map(({ parameter, argument }) => {
        if (parameter.canImportFromCpp) return argument
        return `${parameter.escapedName}_pointer`
      }),
    ]

    if (needsResultPointer) {
      const callSyncParameters = [
        ...cppAdapterParameters,
        'void* NON_NULL result',
      ]
      const callSyncSignature = `void callSync_${swiftClassName}(${callSyncParameters.join(', ')})`
      cppHeaderDeclarations.push(`${callSyncSignature};`)
      cppImplementations.push(
        `
${callSyncSignature} {
  NitroModulesAppleSwift::initializeSwiftValue(result, callback.callSync(${cppCallbackArguments.join(', ')}));
}
`.trim()
      )
      const callSyncArguments = [
        ...swiftAdapterArguments,
        'result.baseAddress!',
      ]
      callSyncBody = `
return withUnsafeTemporaryAllocation(of: ${swiftBridgedReturnType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${swiftBridgedReturnType}>) -> Return in
  bridge.callSync_${swiftClassName}(${callSyncArguments.join(', ')})
  let value = result.baseAddress!.move()
  return ${type.returnType.toSwift('value')}
}
`.trim()
    } else {
      const callSyncSignature = `${cppReturnType} callSync_${swiftClassName}(${cppAdapterParameters.join(', ')})`
      cppHeaderDeclarations.push(`${callSyncSignature};`)
      cppImplementations.push(
        `
${callSyncSignature} {
  return callback.callSync(${cppCallbackArguments.join(', ')});
}
`.trim()
      )
      const callSync = `bridge.callSync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
      callSyncBody = `return ${type.returnType.toSwift(callSync)}`
    }

    const callAsyncSignature = `Promise<${cppReturnType}> callAsync_${swiftClassName}(${cppAdapterParameters.join(', ')})`
    const callAndForgetSignature = `void callAndForget_${swiftClassName}(${cppAdapterParameters.join(', ')})`
    cppHeaderDeclarations.push(
      `${callAsyncSignature};`,
      `${callAndForgetSignature};`
    )
    cppImplementations.push(
      `
${callAsyncSignature} {
  return callback.callAsync(${cppCallbackArguments.join(', ')});
}
`.trim(),
      `
${callAndForgetSignature} {
  callback.callAndForget(${cppCallbackArguments.join(', ')});
}
`.trim()
    )
    callAsyncBody = `return bridge.callAsync_${swiftClassName}(${swiftAdapterArguments.join(', ')})`
    callAndForgetBody = `bridge.callAndForget_${swiftClassName}(${swiftAdapterArguments.join(', ')})`

    // Each pointer borrows its named argument for this invocation only.
    for (const { parameter, argument } of swiftArguments.toReversed()) {
      if (parameter.canImportFromCpp) continue
      callSyncBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}_pointer: UnsafePointer<${parameter.getCode('swift')}>) -> Return in
  ${indent(callSyncBody, '  ')}
}
`.trim()
      callAsyncBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}_pointer: UnsafePointer<${parameter.getCode('swift')}>) -> AsyncResult in
  ${indent(callAsyncBody, '  ')}
}
`.trim()
      callAndForgetBody = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}_pointer: UnsafePointer<${parameter.getCode('swift')}>) -> Void in
  ${indent(callAndForgetBody, '  ')}
}
`.trim()
    }

    const cppClosureParameterDeclarations: string[] = []
    const cppClosureArguments: string[] = []
    const swiftClosureArguments: string[] = []
    const swiftClosureParameterDeclarations: string[] = []
    let cppClosureReturnType = cppReturnType
    let swiftClosureReturnType = swiftBridgedReturnType
    if (needsResultPointer) {
      cppClosureReturnType = 'void'
      swiftClosureReturnType = 'Void'
      cppClosureParameterDeclarations.push('void* NON_NULL')
      cppClosureArguments.push('result')
      swiftClosureParameterDeclarations.push('result: UnsafeMutableRawPointer?')
    }
    for (const [index, parameter] of type.parameters.entries()) {
      cppClosureParameterDeclarations.push(
        cppAdapterParameterDeclarations[index]!
      )
      if (parameter.canImportFromCpp) {
        cppClosureArguments.push(`${parameter.escapedName}_cxx`)
        swiftClosureParameterDeclarations.push(
          `${parameter.escapedName}_cxx: ${parameter.getCode('swift')}`
        )
        swiftClosureArguments.push(
          parameter.toSwift(`${parameter.escapedName}_cxx`)
        )
      } else {
        cppClosureArguments.push(`${parameter.escapedName}_pointer`)
        swiftClosureParameterDeclarations.push(
          `${parameter.escapedName}_pointer: UnsafeRawPointer?`
        )
        // Swift drops nullability from std::function template parameters.
        swiftClosureArguments.push(
          parameter.toSwift(
            `${parameter.escapedName}_pointer!.load(as: ${parameter.getCode('swift')}.self)`
          )
        )
      }
    }
    const cppClosureInvocation = `closure(${cppClosureArguments.join(', ')})`
    let cppFactoryBody = `${cppClosureInvocation};`
    if (!isVoid && !needsResultPointer) {
      cppFactoryBody = `result.emplace(${cppClosureInvocation});`
    }
    for (const parameter of type.parameters.toReversed()) {
      if (parameter.canImportFromCpp) continue
      cppFactoryBody = `
NitroModulesAppleSwift::withSwiftValue(${parameter.escapedName}_cxx, [&](const void* ${parameter.escapedName}_pointer) {
  ${indent(cppFactoryBody, '  ')}
});
`.trim()
    }
    if (needsResultPointer) {
      cppFactoryBody = `
return NitroModulesAppleSwift::makeSwiftValue<${cppReturnType}>([&](void* result) {
  ${indent(cppFactoryBody, '  ')}
});
`.trim()
    } else if (!isVoid) {
      cppFactoryBody = `
std::optional<${cppReturnType}> result;
${cppFactoryBody}
return std::move(result).value();
`.trim()
    }
    const cppClosureType = `std::function<${cppClosureReturnType}(${cppClosureParameterDeclarations.join(', ')})>`
    const createCallbackSignature = `${swiftClassName} create_${swiftClassName}(${cppClosureType} closure)`
    cppHeaderDeclarations.push(`${createCallbackSignature};`)
    cppImplementations.push(
      `
${createCallbackSignature} {
  return ${swiftClassName}::make([closure = std::move(closure)](${cppParameterDeclarations.join(', ')}) -> ${cppReturnType} {
    ${indent(cppFactoryBody, '    ')}
  });
}
`.trim()
    )

    const swiftClosureInvocation = `closure(${swiftClosureArguments.join(', ')})`
    let swiftClosureBody = type.returnType.fromSwift(swiftClosureInvocation)
    if (needsResultPointer) {
      swiftClosureBody = `
let value = ${swiftClosureBody}
result!.assumingMemoryBound(to: ${swiftBridgedReturnType}.self).initialize(to: value)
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
    (parameter) => `${parameter.escapedName}_swift`
  )
  const swiftClosureParameterDeclarations = type.type.parameters.map(
    (parameter) =>
      `${parameter.escapedName}_swift: ${parameter.getCode('swift')}`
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

  public func callSync(_ arguments: Arguments) -> Return {
    ${indent(callSyncBody, '    ')}
  }
  public func callAsync(_ arguments: Arguments) -> AsyncResult {
    ${indent(callAsyncBody, '    ')}
  }
  public func callAndForget(_ arguments: Arguments) {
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

  if (cppImplementations.length > 0) {
    const cppNamespace = NitroConfig.current.getSwiftBridgeNamespace('c++')
    sourceFiles.push({
      name: `${swiftClassName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${swiftClassName}.cpp`)}

#include "${getUmbrellaHeaderName()}"

namespace ${cppNamespace} {
  ${indent(cppImplementations.join('\n\n'), '  ')}
} // namespace ${cppNamespace}
`.trim(),
    })
  }
  return {
    sourceFiles,
    bridge: {
      requiredForwardDeclarations: type.requiredForwardDeclarations,
      requiredDeclarationIncludes: type.requiredDeclarationIncludes,
      requiredImplementationIncludes: type.requiredImplementationIncludes,
      declarations: cppHeaderDeclarations,
      externTemplateDeclarations: [],
    },
  }
}
