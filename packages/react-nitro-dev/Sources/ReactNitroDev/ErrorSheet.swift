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
    if let navigation { configure(navigation, animated: true) } else { present() }
    symbolicate(id, message)
  }

  func hideBuildError() {
    guard content.hideBuildError() else { return }
    if content.isEmpty {
      dismiss()
    } else if let navigation {
      configure(navigation, animated: true)
    }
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
    navigation.sheetPresentationController?.prefersScrollingExpandsWhenScrolledToEdge = false
    configure(navigation, animated: false)
    navigation.presentationController?.delegate = self
    root.present(navigation, animated: true)
    window.becomeFirstResponder()
  }

  func hide() {
    requests.values.forEach { $0.cancel() }
    requests.removeAll()
    content.clear()
    dismiss()
  }

  // Build errors stay open at full height until an update builds again.
  private func configure(_ navigation: UINavigationController, animated: Bool) {
    guard let sheet = navigation.sheetPresentationController else { return }
    let locked = content.hasBuildError
    navigation.isModalInPresentation = locked
    let apply = { [content] in
      sheet.detents = locked ? [.large()] : [content.compactDetent, .large()]
      sheet.selectedDetentIdentifier = locked ? .large : content.compactIdentifier
      sheet.prefersGrabberVisible = locked == false
    }
    if animated { sheet.animateChanges(apply) } else { apply() }
    content.updateExpansion()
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
