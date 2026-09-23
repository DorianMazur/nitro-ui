@MainActor
public enum DevErrors {
  #if DEBUG
  /// Reloads through the current runtime. The runtime replaces this handler when it starts.
  public static var onReload: (() -> Void)?
  #endif

  public static func show(_ message: String, title: String = "Error") {
    #if DEBUG
    // A report during loading would otherwise wait behind the loading view.
    ReloadAnimation.shared.hide()
    ErrorSheet.shared.show(message, title: title)
    #endif
  }

  public static func hide() {
    #if DEBUG
    ErrorSheet.shared.hide()
    #endif
  }
}
