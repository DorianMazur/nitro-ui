import UIKit

@MainActor
public enum DevErrors {
  #if DEBUG
  static var onReload: (() -> Void)?
  static var serverURL: URL?
  #endif

  public static func show(_ message: String, title: String = "Error") {
    #if DEBUG
    ErrorAlerts.shared.show(message, title: title)
    #endif
  }

  static func showBuildError(_ message: String, title: String) {
    #if DEBUG
    ErrorAlerts.shared.showBuildError(message, title: title)
    #endif
  }

  static func hideBuildError() {
    #if DEBUG
    ErrorAlerts.shared.hideBuildError()
    #endif
  }

  public static func hide() {
    #if DEBUG
    ErrorAlerts.shared.hide()
    #endif
  }
}

#if DEBUG
@MainActor
private final class ErrorAlerts: NSObject {
  static let shared = ErrorAlerts()
  private var reports: [(title: String, message: String)] = []
  private var buildError: (title: String, message: String)?
  private var window: UIWindow?
  private weak var appWindow: UIWindow?
  private var requested = false

  private override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(_ message: String, title: String) {
    reports.append((title, message))
    updateNotice()
  }

  func showBuildError(_ message: String, title: String) {
    buildError = (title, message)
    close()
    requested = true
    present()
  }

  func hideBuildError() {
    guard buildError != nil else { return }
    buildError = nil
    close()
    updateNotice()
  }

  func hide() {
    reports.removeAll()
    buildError = nil
    close()
    ErrorNotification.shared.hide()
  }

  private func updateNotice() {
    guard buildError == nil else {
      ErrorNotification.shared.hide()
      return
    }
    let errors = reports.filter { !$0.title.hasSuffix("Warning") }.count
    let warnings = reports.count - errors
    if reports.isEmpty {
      ErrorNotification.shared.hide()
    } else {
      ErrorNotification.shared.show(errors: errors, warnings: warnings) { [weak self] in
        self?.requested = true
        self?.present()
      }
    }
  }

  @objc private func present() {
    updateNotice()
    guard requested, let report = buildError ?? reports.last else { return }
    guard let scene = DevTools.appWindow?.windowScene ?? UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }
    requested = false
    ErrorNotification.shared.hide()
    appWindow = DevTools.appWindow
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .alert
    let root = UIViewController()
    root.view.backgroundColor = .clear
    window.rootViewController = root
    self.window = window
    window.makeKeyAndVisible()

    let alert = UIAlertController(title: report.title, message: report.message, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "Close", style: .cancel) { [weak self] _ in
      self?.close()
      self?.updateNotice()
    })
    root.present(alert, animated: true)
  }

  private func close() {
    window?.rootViewController?.dismiss(animated: false)
    window?.isHidden = true
    window = nil
    appWindow?.makeKey()
    appWindow = nil
  }
}
#endif
