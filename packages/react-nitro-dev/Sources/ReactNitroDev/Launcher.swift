#if DEBUG
import UIKit

/// Shows saved bundles while the dev server is unreachable.
@MainActor
final class Launcher: NSObject {
  static let shared = Launcher()

  private var window: UIWindow?
  private var onOpen: ((String) -> Void)?
  private var onClose: (() -> Void)?
  /// Outlives the runtime, so a restart can open the picked bundle.
  var pendingServerURL: String?

  private override init() {
    super.init()
    // The first connection can fail before the scene is active.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(onOpen: @escaping (String) -> Void, onClose: (() -> Void)?) {
    if let pendingServerURL {
      self.pendingServerURL = nil
      return onOpen(pendingServerURL)
    }
    self.onOpen = onOpen
    self.onClose = onClose
    present()
  }

  func hide() {
    onOpen = nil
    onClose = nil
    guard let window else { return }
    window.isHidden = true
    self.window = nil
    DevTools.appWindow?.makeKey()
  }

  private func close() {
    let onClose = self.onClose
    hide()
    onClose?()
  }

  @objc private func present() {
    guard onOpen != nil, window == nil, let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    let close: (() -> Void)? = onClose == nil ? nil : { [weak self] in self?.close() }
    let list = LauncherViewController(bundles: SavedBundles.list(), onClose: close) { [weak self] serverURL in
      self?.onOpen?(serverURL)
    }
    // A plain window has no ⌘R; above the normal level, DevTools.appWindow skips it.
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .normal + 1
    window.rootViewController = UINavigationController(rootViewController: list)
    self.window = window
    window.makeKeyAndVisible()
  }
}
#endif
