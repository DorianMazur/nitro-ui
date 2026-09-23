#if DEBUG
import UIKit

// TODO: Add a ⌘R key command to the app window's root view controller that calls the reload API
// Marc will expose in react-nitro-runtime. The renderer no longer binds ⌘R.
@MainActor
enum DevTools {
  /// The visible app window in the active scene. Dev windows sit above the normal level.
  static var appWindow: UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }?
      .windows.first { $0.windowLevel == .normal && $0.isHidden == false }
  }
}
#endif
