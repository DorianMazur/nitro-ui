#if DEBUG
import UIKit

/// Shows saved bundles while the dev server is unreachable.
@MainActor
final class Launcher: NSObject {
  static let shared = Launcher()

  private var window: UIWindow?
  private var onOpen: ((String) -> Void)?

  private override init() {
    super.init()
    // The first connection can fail before the scene is active.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(onOpen: @escaping (String) -> Void) {
    self.onOpen = onOpen
    present()
  }

  func hide() {
    onOpen = nil
    window?.isHidden = true
    window = nil
  }

  @objc private func present() {
    guard onOpen != nil, window == nil, let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    let list = LauncherViewController(bundles: SavedBundles.list()) { [weak self] serverURL in
      self?.onOpen?(serverURL)
    }
    let window = DevWindow(windowScene: scene)
    // Stay above the normal level so DevTools.appWindow skips the launcher.
    window.windowLevel = .normal + 1
    window.rootViewController = UINavigationController(rootViewController: list)
    self.window = window
    window.makeKeyAndVisible()
    window.becomeFirstResponder()
  }
}
#endif
