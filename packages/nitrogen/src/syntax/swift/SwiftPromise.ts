import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { PromiseType } from '../types/PromiseType.js'
import { fromSwift, toSwift } from './SwiftType.js'
import { isSwiftTypeSupported, wrapSwiftType } from './wrapSwiftType.js'
import { SwiftPromiseType } from './types/SwiftPromiseType.js'

export function createSwiftPromiseBridge(promiseType: PromiseType): SourceFile {
  const type = wrapSwiftType(promiseType) as SwiftPromiseType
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
  const unsupported = !isSwiftTypeSupported(promiseType)

  let resolveFunc: string
  let resolvedFunc = ''
  let addOnResolvedListenerFunc: string
  if (promiseType.resultingType.kind === 'void') {
    // It's a void specialization
    resolveFunc = `
public func resolve(result: ()) {
  bridge.resolve_${swiftClassName}(self, nil)
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (()) -> Void) {
  bridge.listen_${swiftClassName}(self, .init { _ in
    listener(())
  })
}`.trim()
    resolvedFunc = `
public static func resolved() -> Self {
  let promise = ${bridgeNamespace}.create_${swiftClassName}()
  promise.resolve(result: ())
  return promise
}`.trim()
  } else {
    const result = type.resultingType
    resolveFunc = `
public func resolve(result: ${resultingType}) {
  ${unsupported ? 'fatalError("This promise result is not yet supported by Swift interop")' : `withUnsafePointer(to: ${fromSwift(result, 'result')}) { pointer in\n    bridge.resolve_${swiftClassName}(self, pointer)\n  }`}
}`.trim()
    addOnResolvedListenerFunc = `
public func addOnResolvedListener(_ listener: @escaping @Sendable (${resultingType}) -> Void) {
  bridge.listen_${swiftClassName}(self, .init { pointer in
    ${unsupported ? 'fatalError("This promise result is not yet supported by Swift interop")' : `let value = pointer!.load(as: ${result.getCode('swift')}.self)\n    listener(${toSwift(result, 'value')})`}
  })
}`.trim()
    resolvedFunc = `
public static func resolved(with result: ${resultingType}) -> Self {
  let promise = ${bridgeNamespace}.create_${swiftClassName}()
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
    bridge.reject_${swiftClassName}(self, error.toCpp())
  }

  ${indent(addOnResolvedListenerFunc, '  ')}
  public func addOnRejectedListener(_ listener: @escaping @Sendable (any Error) -> Void) {
    bridge.listenError_${swiftClassName}(self, .init { exceptionPtr in
      listener(RuntimeError.from(cppError: exceptionPtr))
    })
  }
}

extension ${swiftClassName}: @unchecked Sendable {}

extension Promise<${resultingType}> where Self == ${swiftClassName} {
  public static func pending() -> Self {
    return ${bridgeNamespace}.create_${swiftClassName}()
  }

  ${indent(resolvedFunc, '  ')}
  public static func rejected(with error: any Error) -> Self {
    let promise = ${bridgeNamespace}.create_${swiftClassName}()
    promise.reject(error: error)
    return promise
  }

  public static func \`async\`(
    _ priority: TaskPriority? = nil,
    _ run: sending @escaping @isolated(any) () async throws -> ${resultingType}
  ) -> Self {
    let promise = ${bridgeNamespace}.create_${swiftClassName}()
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
    let promise = ${bridgeNamespace}.create_${swiftClassName}()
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
      let promise = ${bridgeNamespace}.create_${swiftClassName}()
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

  return {
    content: code,
    language: 'swift',
    name: `${swiftClassName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }
}
