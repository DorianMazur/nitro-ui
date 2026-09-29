#if DEBUG
import UIKit

@MainActor
final class ErrorNotification: NSObject {
  static let shared = ErrorNotification()

  private var window: UIWindow?
  private var button: UIButton?
  private var onPress: (() -> Void)?

  func show(errors: Int, warnings: Int, onPress: @escaping () -> Void) {
    guard let scene = DevTools.appWindow?.windowScene ?? UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    if window?.windowScene !== scene { hide() }
    let isNew = window == nil
    if isNew { makeWindow(in: scene) }
    self.onPress = onPress

    var style: UIButton.Configuration
    if #available(iOS 26, *) { style = .glass() } else { style = .gray() }
    style.attributedTitle = title(errors: errors, warnings: warnings)
    style.titleAlignment = .center
    style.cornerStyle = .capsule
    style.baseForegroundColor = .label
    style.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 17, bottom: 8, trailing: 17)
    button?.accessibilityLabel = "\(errors) \(errors == 1 ? "error" : "errors"), \(warnings) \(warnings == 1 ? "warning" : "warnings")"

    guard let button, let window else { return }
    window.layoutIfNeeded()
    button.configuration = style
    if isNew {
      button.alpha = 0
      button.transform = CGAffineTransform(translationX: 0, y: 12)
      window.isHidden = false
      UIView.animate(withDuration: 0.25, delay: 0, options: .curveEaseOut) {
        button.alpha = 1
        button.transform = .identity
      }
    } else {
      UIView.animate(withDuration: 0.3, delay: 0, options: [.curveEaseInOut, .beginFromCurrentState]) {
        window.layoutIfNeeded()
      }
    }
  }

  func hide() {
    window?.isHidden = true
    window = nil
    button = nil
    onPress = nil
  }

  private func title(errors: Int, warnings: Int) -> AttributedString {
    var text = AttributedString()
    if errors > 0 { text += part(errors, name: "Error", color: .systemPink) }
    if warnings > 0 {
      if errors > 0 { text += AttributedString("   ") }
      text += part(warnings, name: "Warning", color: .systemYellow)
    }
    return text
  }

  private func part(_ count: Int, name: String, color: UIColor) -> AttributedString {
    var dot = AttributedString("●")
    dot.foregroundColor = color
    dot.font = .systemFont(ofSize: 11)
    dot.baselineOffset = 2
    var label = AttributedString("  \(count) \(name)\(count == 1 ? "" : "s")")
    label.font = .systemFont(ofSize: 15, weight: .medium)
    return dot + label
  }

  private func makeWindow(in scene: UIWindowScene) {
    let window = PassthroughWindow(windowScene: scene)
    window.windowLevel = .normal + 2
    let controller = UIViewController()
    controller.view.backgroundColor = .clear
    window.rootViewController = controller

    let button = UIButton(type: .system)
    button.translatesAutoresizingMaskIntoConstraints = false
    button.addTarget(self, action: #selector(open), for: .touchUpInside)
    controller.view.addSubview(button)
    NSLayoutConstraint.activate([
      button.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
      button.bottomAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.bottomAnchor, constant: -12),
      button.widthAnchor.constraint(lessThanOrEqualTo: controller.view.widthAnchor, constant: -32),
      button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
    ])
    self.window = window
    self.button = button
  }

  @objc private func open() {
    onPress?()
  }
}
#endif
