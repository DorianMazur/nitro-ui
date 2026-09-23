#if DEBUG
import UIKit

@MainActor
final class ErrorSheet: NSObject, UISheetPresentationControllerDelegate {
  static let shared = ErrorSheet()

  private lazy var content = ErrorViewController { [weak self] in self?.dismiss() }
  private var window: UIWindow?
  private weak var appWindow: UIWindow?
  private var pending = false
  var serverURL: URL?
  var isReloading = false {
    didSet { if isReloading == false { present() } }
  }
  private var requests: [UUID: Task<Void, Never>] = [:]

  private override init() {
    super.init()
    // Bundle errors can arrive before the first scene exists.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  private var navigation: UINavigationController? {
    window?.rootViewController?.presentedViewController as? UINavigationController
  }

  func show(_ message: String, title: String) {
    let id = content.append(message, title: title)
    pending = true
    present()
    symbolicate(id, message)
  }

  func showBuildError(_ message: String) {
    let id = content.showBuildError(message)
    pending = true
    if navigation != nil { updateStyle() } else { present() }
    symbolicate(id, message)
  }

  func hideBuildError() {
    guard content.hideBuildError() else { return }
    if content.isEmpty { dismiss() } else { updateStyle() }
  }

  private func symbolicate(_ id: UUID, _ message: String) {
    guard let serverURL, requests[id] == nil else { return }
    requests[id] = Task { [weak self] in
      defer { self?.requests[id] = nil }
      do {
        var request = URLRequest(url: serverURL.appendingPathComponent("symbolicate"))
        request.httpMethod = "POST"
        request.httpBody = Data(message.utf8)
        request.setValue("text/plain; charset=utf-8", forHTTPHeaderField: "Content-Type")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, Task.isCancelled == false else { return }
        let result = try JSONDecoder().decode(ErrorSymbolication.self, from: data)
        self?.content.symbolicate(id, result: result)
      } catch {
        // The original error stays visible when the dev server is unavailable.
      }
    }
  }

  @objc private func present() {
    guard pending == true, window == nil, isReloading == false else { return }
    guard let scene = DevTools.appWindow?.windowScene ?? UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }),
      scene.activationState == .foregroundActive else { return }

    appWindow = DevTools.appWindow
    let window = DevWindow(windowScene: scene)
    let root = UIViewController()
    window.rootViewController = root
    window.windowLevel = .alert
    self.window = window
    window.makeKeyAndVisible()
    let navigation = UINavigationController(rootViewController: content)
    navigation.navigationBar.tintColor = .secondaryLabel
    navigation.toolbar.tintColor = .secondaryLabel
    navigation.setToolbarHidden(false, animated: false)
    presentNavigation(navigation, from: root)
    window.becomeFirstResponder()
  }

  func hide() {
    requests.values.forEach { $0.cancel() }
    requests.removeAll()
    content.clear()
    dismiss()
  }

  // Build errors cover the screen until an update builds again; other reports use a sheet.
  private func presentNavigation(_ navigation: UINavigationController, from root: UIViewController) {
    navigation.modalPresentationStyle = content.hasBuildError ? .fullScreen : .pageSheet
    if let sheet = navigation.sheetPresentationController {
      sheet.detents = [content.compactDetent, .large()]
      sheet.selectedDetentIdentifier = content.compactIdentifier
      sheet.prefersGrabberVisible = true
      sheet.prefersScrollingExpandsWhenScrolledToEdge = false
    }
    navigation.presentationController?.delegate = self
    root.present(navigation, animated: true)
    content.updateExpansion()
  }

  // A presented controller cannot change its style, so present it again.
  private func updateStyle() {
    guard let navigation, let root = window?.rootViewController, navigation.isBeingDismissed == false,
          navigation.modalPresentationStyle != (content.hasBuildError ? .fullScreen : .pageSheet) else { return }
    root.dismiss(animated: true) { [weak self] in
      guard let self, self.window?.rootViewController === root, root.presentedViewController == nil else { return }
      self.presentNavigation(navigation, from: root)
    }
  }

  private func dismiss() {
    pending = false
    navigation?.setViewControllers([], animated: false)
    window?.rootViewController?.dismiss(animated: false)
    window?.isHidden = true
    window = nil
    appWindow?.makeKey()
    appWindow = nil
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    dismiss()
  }

  func sheetPresentationControllerDidChangeSelectedDetentIdentifier(_ sheetPresentationController: UISheetPresentationController) {
    content.updateExpansion()
  }
}
#endif
