#if DEBUG
import UIKit

@MainActor
public enum DevTools {
  /// The visible app window in the active scene. Dev windows sit above the normal level.
  static var appWindow: UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }?
      .windows.first { $0.windowLevel == .normal && $0.isHidden == false }
  }

  public static func finishReload() {
    ReloadAnimation.shared.hide()
  }
}
#endif
