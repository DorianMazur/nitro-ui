// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevBundles: @preconcurrency HybridDevBundlesSpec {
  @MainActor func save(serverURL: String, code: String) throws {
    try SavedBundles.save(code, from: serverURL)
  }

  @MainActor func read(serverURL: String) throws -> String {
    try SavedBundles.read(from: serverURL)
  }

  @MainActor func showLauncher(onOpen: @escaping (_ serverURL: String) -> Void) throws {
    #if DEBUG
    Launcher.shared.show(onOpen: onOpen)
    #endif
  }

  @MainActor func hideLauncher() throws {
    #if DEBUG
    Launcher.shared.hide()
    #endif
  }
}
