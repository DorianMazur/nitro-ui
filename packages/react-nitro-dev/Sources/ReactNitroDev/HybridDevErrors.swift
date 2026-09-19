// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevErrors: @preconcurrency HybridDevErrorsSpec {
  @MainActor func show(message: String, title: String) throws {
    DevErrors.show(message, title: title)
  }

  @MainActor func hide() throws {
    DevErrors.hide()
  }
}
