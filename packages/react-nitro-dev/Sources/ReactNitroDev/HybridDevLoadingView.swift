final class HybridDevLoadingView: @preconcurrency HybridDevLoadingViewSpec {
  @MainActor func show(mode: ReloadMode) throws {
    #if DEBUG
    ReloadAnimation.shared.show(mode: mode)
    #endif
  }

  @MainActor func hide() throws {
    #if DEBUG
    ReloadAnimation.shared.hide()
    #endif
  }
}
