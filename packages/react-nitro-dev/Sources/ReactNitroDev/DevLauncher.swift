#if DEBUG
import Foundation

/// Lets an app select a Debug server before it starts JavaScript.
@MainActor
public enum DevLauncher {
  public static func show(onOpen: @escaping (String, Bool) -> Void) {
    Launcher.shared.show(onOpen: onOpen, onClose: nil)
  }

  public static func hide() {
    Launcher.shared.hide()
  }

  public static func prepareSession(serverURL: String, fromCache: Bool) {
    Launcher.shared.session = (serverURL: serverURL, fromCache: fromCache, appLoaded: false)
  }

  public static func markAppLoaded() {
    Launcher.shared.session?.appLoaded = true
  }
}
#endif
