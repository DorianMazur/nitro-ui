import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { createSwiftInteropFiles } from './SwiftInteropFiles.js'
import type { SwiftPromiseType } from './types/SwiftPromiseType.js'

export function createSwiftPromiseBridge(type: SwiftPromiseType): SourceFile[] {
  const promiseType = type.type
  const swiftClassName = type.specializationName
  const bridgeNamespace = NitroConfig.current.getSwiftBridgeNamespace('swift')

  const swiftRequiredImports = promiseType
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  swiftRequiredImports.push('import NitroModulesAppleSwift')
  swiftRequiredImports.push('import CxxStdlib')
  swiftRequiredImports.push('import Dispatch')
  swiftRequiredImports.push(
    `import ${NitroConfig.current.getIosModuleName()}AppleCxx`
  )
  const swiftImports = swiftRequiredImports.filter(isNotDuplicate)

  const swiftResultType = promiseType.resultingType.getCode('swift')
  const bridgedResultType = type.resultingType
  const cppHeaderDeclarations = [
    `using ${swiftClassName} = ${type.getCode('c++')};`,
  ]
  const cppImplementations: string[] = []
  const cppExternTemplateDeclarations: string[] = []
  const cppTemplateInstantiations: string[] = []
  if (!bridgedResultType.canImportFromCpp) {
    // These methods touch Promise<T>::State. Instantiate them in C++ where
    // the Swift value is complete, while Swift still calls the original API.
    const cppPromiseType = `Promise<${bridgedResultType.getCode('c++')}>`
    const cppStateMethodSignatures = [
      `${cppPromiseType} ${cppPromiseType}::pending()`,
      `void ${cppPromiseType}::reject(std::exception_ptr&&) const`,
      `void ${cppPromiseType}::addOnRejectedListener(${cppPromiseType}::OnRejectedFunc) const`,
    ]
    cppExternTemplateDeclarations.push(
      `
namespace margelo::nitro {
${cppStateMethodSignatures.map((m) => `extern template ${m};`).join('\n')}
}
`.trim()
    )
    cppTemplateInstantiations.push(
      `
namespace margelo::nitro {
${cppStateMethodSignatures.map((m) => `template ${m};`).join('\n')}
}
`.trim()
    )
  }
  let resolveBody: string
  let addOnResolvedListenerBody: string
  if (bridgedResultType.kind === 'void') {
    resolveBody = 'resolve()'
    addOnResolvedListenerBody = `
addOnResolvedListener(.init { () -> Void in
  listener(())
})
`.trim()
  } else if (bridgedResultType.canImportFromCpp) {
    resolveBody = `resolve(consuming: ${bridgedResultType.fromSwift('result')})`
    addOnResolvedListenerBody = `
addOnResolvedListener(.init { (value: ${bridgedResultType.getCode('swift')}) -> Void in
  listener(${bridgedResultType.toSwift('value')})
})
`.trim()
  } else {
    resolveBody = `
withUnsafePointer(to: ${bridgedResultType.fromSwift('result')}) { (pointer: UnsafePointer<${bridgedResultType.getCode('swift')}>) -> Void in
  bridge.resolve_${swiftClassName}(self, pointer)
}
`.trim()
    // Swift drops nullability annotations from std::function template parameters.
    addOnResolvedListenerBody = `
bridge.listen_${swiftClassName}(self, .init { (pointer: UnsafeRawPointer?) -> Void in
  let value = pointer!.load(as: ${bridgedResultType.getCode('swift')}.self)
  listener(${bridgedResultType.toSwift('value')})
})
`.trim()
    const cppResolveSignature = `void resolve_${swiftClassName}(const ${swiftClassName}& promise, const void* NON_NULL value)`
    const cppListenerSignature = `void listen_${swiftClassName}(const ${swiftClassName}& promise, std::function<void(const void* NON_NULL)> listener)`
    cppHeaderDeclarations.push(
      `${cppResolveSignature};`,
      `${cppListenerSignature};`
    )
    cppImplementations.push(
      `
${cppResolveSignature} {
  promise.resolve(NitroModulesAppleSwift::copySwiftValue<${bridgedResultType.getCode('c++')}>(value));
}
`.trim(),
      `
${cppListenerSignature} {
  promise.addOnResolvedListener([listener = std::move(listener)](const ${bridgedResultType.getCode('c++')}& value) {
    NitroModulesAppleSwift::withSwiftValue(value, listener);
  });
}
`.trim()
    )
  }

  let resolveFunction: string
  let resolvedFunction = ''
  let addOnResolvedListenerFunction: string
  if (promiseType.resultingType.kind === 'void') {
    // It's a void specialization
    resolveFunction = `
public func resolve(result: ()) {
  ${indent(resolveBody, '  ')}
}
`.trim()
    addOnResolvedListenerFunction = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (()) -> Void) {
  ${indent(addOnResolvedListenerBody, '  ')}
}
`.trim()
    resolvedFunction = `
public static func resolved() -> Self {
  let promise = ${swiftClassName}.__pending()
  promise.resolve(result: ())
  return promise
}
`.trim()
  } else {
    resolveFunction = `
public func resolve(result: ${swiftResultType}) {
  ${indent(resolveBody, '  ')}
}
`.trim()
    addOnResolvedListenerFunction = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (${swiftResultType}) -> Void) {
  ${indent(addOnResolvedListenerBody, '  ')}
}
`.trim()
    resolvedFunction = `
public static func resolved(with result: ${swiftResultType}) -> Self {
  let promise = ${swiftClassName}.__pending()
  promise.resolve(result: result)
  return promise
}
`.trim()
  }

  const swiftCode = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${swiftImports.join('\n')}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Promise {
  public typealias T = ${swiftResultType}
  private typealias bridge = ${bridgeNamespace}

  ${indent(resolveFunction, '  ')}
  public func reject(error: any Error) {
    reject(consuming: error.toCpp())
  }

  ${indent(addOnResolvedListenerFunction, '  ')}
  public func addOnRejectedListener(_ listener: @escaping @Sendable (any Error) -> Void) {
    addOnRejectedListener(.init { (exceptionPtr: std.exception_ptr) -> Void in
      listener(RuntimeError.from(cppError: exceptionPtr))
    })
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${swiftResultType}> where Self == ${swiftClassName} {
  public static func pending() -> Self {
    return ${swiftClassName}.__pending()
  }

  ${indent(resolvedFunction, '  ')}
  public static func rejected(with error: any Error) -> Self {
    let promise = ${swiftClassName}.__pending()
    promise.reject(error: error)
    return promise
  }

  public static func \`async\`(
    _ priority: TaskPriority? = nil,
    _ run: sending @escaping @isolated(any) () async throws -> ${swiftResultType}
  ) -> Self {
    let promise = ${swiftClassName}.__pending()
    Task(priority: priority) { () async -> Void in
      do {
        promise.resolve(result: try await run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }

  public static func parallel(
    _ queue: DispatchQueue = .global(),
    _ run: @escaping @Sendable () throws -> ${swiftResultType}
  ) -> Self {
    let promise = ${swiftClassName}.__pending()
    queue.async { () -> Void in
      do {
        promise.resolve(result: try run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }
}

extension Promise<${swiftResultType}> {
  func toCpp() -> ${swiftClassName} {
    if let self = self as? ${swiftClassName} {
      return self
    } else {
      let promise = ${swiftClassName}.__pending()
      self.addOnResolvedListener { (result: ${swiftResultType}) -> Void in
        promise.resolve(result: result)
      }
      self.addOnRejectedListener { (error: any Error) -> Void in
        promise.reject(error: error)
      }
      return promise
    }
  }
}
`.trim()

  const cppBridge = createSwiftInteropFiles(
    swiftClassName,
    type,
    cppHeaderDeclarations,
    cppImplementations,
    cppExternTemplateDeclarations,
    cppTemplateInstantiations
  )
  return [
    {
      content: swiftCode,
      language: 'swift',
      name: `${swiftClassName}.swift`,
      platform: 'ios',
      subdirectory: ['swift'],
      requiredImports: [cppBridge.cppHeaderImport],
    },
    ...cppBridge.sourceFiles,
  ]
}
