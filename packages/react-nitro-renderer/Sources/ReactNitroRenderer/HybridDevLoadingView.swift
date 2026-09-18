final class HybridDevLoadingView: HybridDevLoadingViewSpec {
  func show(mode: ReloadMode) throws {
    #if DEBUG
    ReloadAnimation.shared.show(mode: mode)
    #endif
  }

  func hide() throws {
    #if DEBUG
    ReloadAnimation.shared.hide()
    #endif
  }
}
