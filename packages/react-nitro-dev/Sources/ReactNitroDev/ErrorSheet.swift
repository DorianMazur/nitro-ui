#if DEBUG
import UIKit

@MainActor
final class ErrorSheet: NSObject, UISheetPresentationControllerDelegate {
  static let shared = ErrorSheet()

  private lazy var content = ErrorViewController { [weak self] in self?.dismiss() }
  // A build error covers the sheet full screen until an update builds again.
  private lazy var buildContent = ErrorViewController {}
  private var window: UIWindow?
  private var sheet: UINavigationController?
  private var buildScreen: UINavigationController?
  private weak var appWindow: UIWindow?
  private var sheetRequested = false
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

  func show(_ message: String, title: String) {
    let id = content.append(message, title: title)
    updateNotification()
    symbolicate(id, message, in: content)
  }

  func showBuildError(_ message: String, title: String) {
    let id = buildContent.showBuildError(message, title: title)
    updateNotification()
    symbolicateThenPresent(id, message, in: buildContent)
  }

  private func open() {
    guard content.isEmpty == false else { return }
    sheetRequested = true
    present()
  }

  private func updateNotification() {
    let counts = content.notificationCounts
    guard sheetRequested == false, window == nil, buildContent.isEmpty,
          counts.errors + counts.warnings > 0 else {
      ErrorNotification.shared.hide()
      return
    }
    ErrorNotification.shared.show(errors: counts.errors, warnings: counts.warnings) { [weak self] in self?.open() }
  }

  // Wait briefly for a build error's mapped source before opening its full-screen view.
  private func symbolicateThenPresent(_ id: UUID, _ message: String, in controller: ErrorViewController) {
    // A screen already showing updates in place; only a new one waits.
    let onScreen = controller === content ? sheet != nil : buildScreen != nil
    guard onScreen == false else { return symbolicate(id, message, in: controller) }
    symbolicate(id, message, in: controller) { [weak self] in
      // A newer report may have replaced this one; its own request opens the sheet.
      if controller.shownReportID == id { self?.present() }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in self?.present() }
  }

  func hideBuildError() {
    guard buildContent.hideBuildError() else { return }
    guard sheetRequested, content.isEmpty == false else { return dismiss() }
    guard let buildScreen else { return present() }
    self.buildScreen = nil
    buildScreen.presentingViewController?.dismiss(animated: true) { [weak self] in self?.presentDue() }
  }

  private func symbolicate(_ id: UUID, _ message: String, in controller: ErrorViewController, then done: @escaping () -> Void = {}) {
    guard let serverURL else { return done() }
    // The request in flight finishes this report.
    guard requests[id] == nil else { return }
    requests[id] = Task { [weak self] in
      defer {
        self?.requests[id] = nil
        done()
      }
      do {
        var request = URLRequest(url: serverURL.appendingPathComponent("symbolicate"))
        request.httpMethod = "POST"
        request.httpBody = Data(message.utf8)
        request.setValue("text/plain; charset=utf-8", forHTTPHeaderField: "Content-Type")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, Task.isCancelled == false else { return }
        let result = try JSONDecoder().decode(ErrorSymbolication.self, from: data)
        controller.symbolicate(id, result: result)
      } catch {
        // The original error stays visible when the dev server is unavailable.
      }
    }
  }

  @objc private func present() {
    updateNotification()
    guard (sheetRequested || buildContent.isEmpty == false), isReloading == false else { return }
    if window == nil {
      guard let scene = DevTools.appWindow?.windowScene ?? UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene })
        .first(where: { $0.activationState == .foregroundActive }),
        scene.activationState == .foregroundActive else { return }

      appWindow = DevTools.appWindow
      let window = DevWindow(windowScene: scene)
      window.rootViewController = UIViewController()
      window.windowLevel = .alert
      self.window = window
      window.makeKeyAndVisible()
      window.becomeFirstResponder()
    }
    presentDue()
  }

  // Presents the sheet for reports, then the build error on top of it. Each presentation
  // calls this again when it finishes, because UIKit presents one controller at a time.
  private func presentDue() {
    guard let root = window?.rootViewController else { return }
    if sheetRequested, sheet == nil, content.isEmpty == false, root.presentedViewController == nil {
      let sheet = navigation(for: content)
      if let presentation = sheet.sheetPresentationController {
        presentation.detents = [content.compactDetent, .large()]
        presentation.selectedDetentIdentifier = content.compactIdentifier
        presentation.prefersGrabberVisible = true
        presentation.prefersScrollingExpandsWhenScrolledToEdge = false
      }
      sheet.presentationController?.delegate = self
      self.sheet = sheet
      root.present(sheet, animated: true) { [weak self] in self?.presentDue() }
      content.updateExpansion()
      return
    }
    let top: UIViewController = sheet ?? root
    guard buildScreen == nil, buildContent.isEmpty == false, top.presentedViewController == nil,
          top.isBeingPresented == false else { return }
    let buildScreen = navigation(for: buildContent)
    // Full screen would remove the sheet's view and rebuild it on return, which flashed the code.
    buildScreen.modalPresentationStyle = .overFullScreen
    buildScreen.modalPresentationCapturesStatusBarAppearance = true
    self.buildScreen = buildScreen
    top.present(buildScreen, animated: true)
    buildContent.updateExpansion()
  }

  private func navigation(for controller: ErrorViewController) -> UINavigationController {
    let navigation = UINavigationController(rootViewController: controller)
    navigation.navigationBar.tintColor = .secondaryLabel
    navigation.toolbar.tintColor = .secondaryLabel
    navigation.setToolbarHidden(false, animated: false)
    return navigation
  }

  func hide() {
    requests.values.forEach { $0.cancel() }
    requests.removeAll()
    content.clear()
    buildContent.clear()
    dismiss()
  }

  private func dismiss() {
    sheetRequested = false
    // Release the controllers so the next presentation can embed them again.
    sheet?.setViewControllers([], animated: false)
    buildScreen?.setViewControllers([], animated: false)
    sheet = nil
    buildScreen = nil
    window?.rootViewController?.dismiss(animated: false)
    window?.isHidden = true
    window = nil
    appWindow?.makeKey()
    appWindow = nil
    updateNotification()
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    dismiss()
  }

  func sheetPresentationControllerDidChangeSelectedDetentIdentifier(_ sheetPresentationController: UISheetPresentationController) {
    content.updateExpansion()
  }
}
#endif
