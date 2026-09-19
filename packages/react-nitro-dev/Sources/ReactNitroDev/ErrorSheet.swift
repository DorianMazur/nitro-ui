#if DEBUG
import UIKit

@MainActor
final class ErrorSheet: NSObject, UIAdaptivePresentationControllerDelegate {
  static let shared = ErrorSheet()

  private let textView = UITextView()
  private let content = UIViewController()
  private var window: UIWindow?
  private weak var appWindow: UIWindow?
  private var pending = false

  private override init() {
    super.init()
    textView.isEditable = false
    textView.font = .monospacedSystemFont(ofSize: 14, weight: .regular)
    textView.textContainerInset = UIEdgeInsets(top: 16, left: 16, bottom: 16, right: 16)
    textView.backgroundColor = .systemBackground
    content.view = textView
    content.navigationItem.rightBarButtonItem = UIBarButtonItem(
      barButtonSystemItem: .done, target: self, action: #selector(hide)
    )
    // Bundle errors can arrive before the first scene exists.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(_ message: String, title: String) {
    content.title = title
    textView.text = message
    pending = true
    present()
  }

  @objc private func present() {
    guard pending == true, window == nil else { return }
    guard let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    appWindow = scene.windows.first(where: \.isKeyWindow)
    let window = DevWindow(windowScene: scene)
    let root = UIViewController()
    window.rootViewController = root
    window.windowLevel = .alert
    self.window = window
    window.makeKeyAndVisible()
    let navigation = UINavigationController(rootViewController: content)
    navigation.presentationController?.delegate = self
    root.present(navigation, animated: true)
    window.becomeFirstResponder()
  }

  @objc func hide() {
    pending = false
    window?.isHidden = true
    window = nil
    textView.text = nil
    appWindow?.makeKey()
    appWindow = nil
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    hide()
  }
}
#endif
