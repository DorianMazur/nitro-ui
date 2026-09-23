import CxxStdlib
import Foundation
import NitroModulesAppleSwift
import ReactNitroRuntimeCxx
#if DEBUG
import ReactNitroDev
#endif

/// A Hermes runtime with Nitro and the core and renderer HybridObjects installed.
/// JavaScript runs on the main thread so it can call UIKit synchronously.
@MainActor
public final class JSRuntime {
  private var runtime: margelo.nitro.JSRuntime
  private let bundle: Bundle

  /// Creates a runtime that resolves JavaScript files relative to the given bundle.
  public init(bundle: Bundle = .main, onReload: (@convention(c) () -> Void)? = nil) {
    self.bundle = bundle
    self.runtime = margelo.nitro.JSRuntime(onReload)
    #if DEBUG
    DevErrors.onReload = { [weak self] in self?.reload() }
    #endif
  }

  /// Prepares a bundle resource for later execution, throwing on loading or parsing errors.
  public func prepareJavaScript(fromFile path: String) throws -> PreparedJavaScript {
    let resolvedPath = resolveFilePath(path)
    let result = self.runtime.prepareJavaScriptFromFile(std.string(resolvedPath))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return PreparedJavaScript(value: result.copyValue())
  }

  /// Executes prepared JavaScript and returns its stringified result.
  public func runPreparedJavaScript(preparedJavaScript: PreparedJavaScript) throws -> String {
    let result = self.runtime.runPreparedJavaScript(preparedJavaScript.value)
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return String(result.copyValue())
  }

  /// Executes a bundle resource and returns its stringified result.
  public func runJavaScript(fromFile path: String) throws -> String {
    let resolvedPath = resolveFilePath(path)
    let result = self.runtime.runJavaScriptFromFile(std.string(resolvedPath))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return String(result.copyValue())
  }

  private func reload() {
    let result = runtime.reload()
    if result.hasError() {
      print("❌ JS reload failed:", RuntimeError.from(cppError: result.error()))
    }
  }

  private func resolveFilePath(_ path: String) -> String {
    return bundle.bundleURL.appendingPathComponent(path).path
  }
}
