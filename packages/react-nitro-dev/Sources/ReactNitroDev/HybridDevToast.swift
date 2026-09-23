// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevToast: @preconcurrency HybridDevToastSpec {
  @MainActor func show(message: String, symbol: String, onPress: (() -> Void)?) throws {
    #if DEBUG
    Toast.shared.show(message, symbol: symbol, onPress: onPress)
    #endif
  }

  @MainActor func hide() throws {
    #if DEBUG
    Toast.shared.hide()
    #endif
  }
}
