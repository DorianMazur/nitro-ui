#if DEBUG
import UIKit

@MainActor
public enum DevTools {
  static private(set) weak var appWindow: UIWindow?

  public static func attach(to window: UIWindow) {
    appWindow = window
  }

  public static func detach(from window: UIWindow) {
    guard appWindow === window else { return }
    DevErrors.hide()
    ReloadAnimation.shared.cancel()
    appWindow = nil
  }

  public static func finishReload() {
    ReloadAnimation.shared.hide()
  }
}
#endif
