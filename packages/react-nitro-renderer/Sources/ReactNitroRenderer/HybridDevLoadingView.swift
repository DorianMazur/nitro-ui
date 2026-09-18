final class HybridDevLoadingView: HybridDevLoadingViewSpec {
  func show(message: String) throws {
    #if DEBUG
    BundleLoadingView.shared.show(message: message)
    #endif
  }

  func hide() throws {
    #if DEBUG
    BundleLoadingView.shared.hide()
    #endif
  }
}
