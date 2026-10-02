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

  const requiredImports = promiseType
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  requiredImports.push('import NitroModulesAppleSwift')
  requiredImports.push('import CxxStdlib')
  requiredImports.push('import Dispatch')
  requiredImports.push(
    `import ${NitroConfig.current.getIosModuleName()}AppleCxx`
  )
  const imports = requiredImports.filter(isNotDuplicate)

  const resultingType = promiseType.resultingType.getCode('swift')
  const result = type.resultingType
  const declarations = [`using ${swiftClassName} = ${type.getCode('c++')};`]
  const implementations: string[] = []
  const externDeclarations: string[] = []
  const instantiations: string[] = []
  if (!result.canImportFromCpp) {
    // These methods touch Promise<T>::State. Instantiate them in C++ where
    // the Swift value is complete, while Swift still calls the original API.
    const promise = `Promise<${result.getCode('c++')}>`
    const methods = [
      `${promise} ${promise}::pending()`,
      `void ${promise}::reject(std::exception_ptr&&) const`,
      `void ${promise}::addOnRejectedListener(${promise}::OnRejectedFunc) const`,
    ]
    externDeclarations.push(
      `namespace margelo::nitro {\n${methods.map((m) => `extern template ${m};`).join('\n')}\n}`
    )
    instantiations.push(
      `namespace margelo::nitro {\n${methods.map((m) => `template ${m};`).join('\n')}\n}`
    )
  }
  let resolveBody: string
  let listenerBody: string
  if (result.kind === 'void') {
    resolveBody = 'resolve()'
    listenerBody = 'addOnResolvedListener(.init { listener(()) })'
  } else if (result.canImportFromCpp) {
    resolveBody = `resolve(consuming: ${result.fromSwift('result')})`
    listenerBody = `addOnResolvedListener(.init { value in\n  listener(${result.toSwift('value')})\n})`
  } else {
    resolveBody = `withUnsafePointer(to: ${result.fromSwift('result')}) { pointer in\n  bridge.resolve_${swiftClassName}(self, pointer)\n}`
    // Swift drops nullability annotations from std::function template parameters.
    listenerBody = `bridge.listen_${swiftClassName}(self, .init { pointer in
  let value = pointer!.load(as: ${result.getCode('swift')}.self)
  listener(${result.toSwift('value')})
})`
    const resolveSignature = `void resolve_${swiftClassName}(const ${swiftClassName}& promise, const void* NON_NULL value)`
    const listenerSignature = `void listen_${swiftClassName}(const ${swiftClassName}& promise, std::function<void(const void* NON_NULL)> listener)`
    declarations.push(`${resolveSignature};`, `${listenerSignature};`)
    implementations.push(
      `${resolveSignature} {
  promise.resolve(NitroModulesAppleSwift::copySwiftValue<${result.getCode('c++')}>(value));
}`,
      `${listenerSignature} {
  promise.addOnResolvedListener([listener = std::move(listener)](const ${result.getCode('c++')}& value) {
    NitroModulesAppleSwift::withSwiftValue(value, listener);
  });
}`
    )
  }

  let resolveFunc: string
  let resolvedFunc = ''
  let addOnResolvedListenerFunc: string
  if (promiseType.resultingType.kind === 'void') {
    // It's a void specialization
    resolveFunc = `
public func resolve(result: ()) {
  ${indent(resolveBody, '  ')}
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (()) -> Void) {
  ${indent(listenerBody, '  ')}
}`.trim()
    resolvedFunc = `
public static func resolved() -> Self {
  let promise = ${swiftClassName}.__pending()
  promise.resolve(result: ())
  return promise
}`.trim()
  } else {
    resolveFunc = `
public func resolve(result: ${resultingType}) {
  ${indent(resolveBody, '  ')}
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (${resultingType}) -> Void) {
  ${indent(listenerBody, '  ')}
}`.trim()
    resolvedFunc = `
public static func resolved(with result: ${resultingType}) -> Self {
  let promise = ${swiftClassName}.__pending()
  promise.resolve(result: result)
  return promise
}`.trim()
  }

  const code = `
${createFileMetadataString(`${swiftClassName}.swift`)}

${imports.join('\n')}

public typealias ${swiftClassName} = ${bridgeNamespace}.${swiftClassName}

extension ${swiftClassName}: Promise {
  public typealias T = ${resultingType}
  private typealias bridge = ${bridgeNamespace}

  ${indent(resolveFunc, '  ')}
  public func reject(error: any Error) {
    reject(consuming: error.toCpp())
  }

  ${indent(addOnResolvedListenerFunc, '  ')}
  public func addOnRejectedListener(_ listener: @escaping @Sendable (any Error) -> Void) {
    addOnRejectedListener(.init { exceptionPtr in
      listener(RuntimeError.from(cppError: exceptionPtr))
    })
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${resultingType}> where Self == ${swiftClassName} {
  public static func pending() -> Self {
    return ${swiftClassName}.__pending()
  }

  ${indent(resolvedFunc, '  ')}
  public static func rejected(with error: any Error) -> Self {
    let promise = ${swiftClassName}.__pending()
    promise.reject(error: error)
    return promise
  }

  public static func \`async\`(
    _ priority: TaskPriority? = nil,
    _ run: sending @escaping @isolated(any) () async throws -> ${resultingType}
  ) -> Self {
    let promise = ${swiftClassName}.__pending()
    Task(priority: priority) {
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
    _ run: @escaping @Sendable () throws -> ${resultingType}
  ) -> Self {
    let promise = ${swiftClassName}.__pending()
    queue.async {
      do {
        promise.resolve(result: try run())
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }
}

extension Promise<${resultingType}> {
  func toCpp() -> ${swiftClassName} {
    if let self = self as? ${swiftClassName} {
      return self
    } else {
      let promise = ${swiftClassName}.__pending()
      self.addOnResolvedListener { result in
        promise.resolve(result: result)
      }
      self.addOnRejectedListener { error in
        promise.reject(error: error)
      }
      return promise
    }
  }
}
  `.trim()

  return [
    {
      content: code,
      language: 'swift',
      name: `${swiftClassName}.swift`,
      platform: 'ios',
      subdirectory: [],
    },
    ...createSwiftInteropFiles(
      swiftClassName,
      type.getRequiredImports('c++'),
      declarations,
      implementations,
      externDeclarations,
      instantiations
    ),
  ]
}
