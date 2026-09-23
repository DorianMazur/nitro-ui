// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevBundles: @preconcurrency HybridDevBundlesSpec {
  @MainActor func save(serverURL: String, code: String) throws {
    try SavedBundles.save(code, from: serverURL)
    #if DEBUG
    // A bundle from the server replaces a pick that has not opened yet.
    Launcher.shared.pendingServerURL = nil
    #endif
  }

  @MainActor func read(serverURL: String) throws -> String {
    try SavedBundles.read(from: serverURL)
  }

  @MainActor func showLauncher(onOpen: @escaping (_ serverURL: String) -> Void, onClose: (() -> Void)?) throws {
    #if DEBUG
    Launcher.shared.show(onOpen: onOpen, onClose: onClose)
    #endif
  }

  @MainActor func openAfterRestart(serverURL: String) throws {
    #if DEBUG
    Launcher.shared.pendingServerURL = serverURL
    #endif
  }

  @MainActor func hideLauncher() throws {
    #if DEBUG
    Launcher.shared.hide()
    #endif
  }
}
