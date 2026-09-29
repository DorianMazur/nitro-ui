#if DEBUG
import UIKit

/// Shows nearby dev servers and saved bundles.
@MainActor
final class Launcher: NSObject {
  static let shared = Launcher()
  private static let lastServerURLKey = "ReactNitroDev.lastServerURL"
  private static let lastServerNameKey = "ReactNitroDev.lastServerName"

  private var window: UIWindow?
  private var onOpen: ((String, Bool) -> Void)?
  private var onClose: (() -> Void)?
  private var shouldRestoreLastServer = true
  private var attemptedURL: String?
  /// Outlives the runtime, so a restart can use the picked server.
  var pendingServer: (url: String, useSavedBundle: Bool)?
  var session: (serverURL: String, fromCache: Bool, appLoaded: Bool)?

  private override init() {
    super.init()
    // The first connection can fail before the scene is active.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(onOpen: @escaping (String, Bool) -> Void, onClose: (() -> Void)?) {
    let restoreLastServer = shouldRestoreLastServer
    shouldRestoreLastServer = false
    if let pendingServer {
      self.pendingServer = nil
      onOpen(pendingServer.url, pendingServer.useSavedBundle)
      // open() hides the launcher before the connection can fail.
      attemptedURL = pendingServer.url
      return
    }
    let savedBundles = SavedBundles.list()
    if restoreLastServer,
       let url = UserDefaults.standard.string(forKey: Self.lastServerURLKey) ?? savedBundles.first?.serverURL {
      onOpen(url, savedBundles.contains(where: { $0.serverURL == url }))
      attemptedURL = url
      return
    }
    self.onOpen = onOpen
    self.onClose = onClose
    present()
  }

  func hide() {
    onOpen = nil
    onClose = nil
    attemptedURL = nil
    guard let window else { return }
    let list = (window.rootViewController as? UINavigationController)?.topViewController as? LauncherViewController
    list?.stopBrowsing()
    window.isHidden = true
    self.window = nil
    DevTools.appWindow?.makeKey()
  }

  private func close() {
    let onClose = self.onClose
    hide()
    onClose?()
  }

  private func select(_ url: String, name: String?, useSavedBundle: Bool) {
    attemptedURL = nil
    UserDefaults.standard.set(url, forKey: Self.lastServerURLKey)
    UserDefaults.standard.set(name, forKey: Self.lastServerNameKey)
    onOpen?(url, useSavedBundle)
  }

  @objc private func present() {
    guard onOpen != nil, window == nil, let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    let close: (() -> Void)? = onClose == nil ? nil : { [weak self] in self?.close() }
    let reconnect = attemptedURL.flatMap { url in
      UserDefaults.standard.string(forKey: Self.lastServerNameKey).map { (name: $0, url: url) }
    }
    let list = LauncherViewController(bundles: SavedBundles.list(), reconnect: reconnect, onClose: close) { [weak self] url, name, useSavedBundle in
      self?.select(url, name: name, useSavedBundle: useSavedBundle)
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
