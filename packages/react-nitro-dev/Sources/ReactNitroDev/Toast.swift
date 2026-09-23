#if DEBUG
import UIKit

/// A pink glass pill that slides in below the status bar.
@MainActor
final class Toast: NSObject {
  static let shared = Toast()

  private var window: UIWindow?
  private var onPress: (() -> Void)?

  func show(_ message: String, symbol: String, onPress: (() -> Void)?) {
    hide()
    guard let scene = UIApplication.shared.connectedScenes
      .compactMap({ $0 as? UIWindowScene })
      .first(where: { $0.activationState == .foregroundActive }) else { return }

    let window = PassthroughWindow(windowScene: scene)
    // Above the app and launcher, below the error sheet. Never key, so ⌘R still reaches the app.
    window.windowLevel = .alert - 1
    let controller = UIViewController()
    window.rootViewController = controller
    let pill = makePill(message, symbol: symbol)
    controller.view.addSubview(pill)
    NSLayoutConstraint.activate([
      pill.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
      pill.topAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.topAnchor, constant: 8),
      pill.widthAnchor.constraint(lessThanOrEqualTo: controller.view.widthAnchor, constant: -32),
    ])
    window.isHidden = false
    controller.view.layoutIfNeeded()
    pill.transform = CGAffineTransform(translationX: 0, y: -pill.frame.maxY)
    UIViewPropertyAnimator(duration: 0.5, dampingRatio: 0.75) { pill.transform = .identity }.startAnimation()
    self.window = window
    self.onPress = onPress
  }

  func hide() {
    guard let window, let pill = window.rootViewController?.view.subviews.first else { return }
    self.window = nil
    onPress = nil
    let exit = UIViewPropertyAnimator(duration: 0.25, curve: .easeIn) {
      pill.transform = CGAffineTransform(translationX: 0, y: -pill.frame.maxY)
    }
    exit.addCompletion { _ in window.isHidden = true }
    exit.startAnimation()
  }

  private func makePill(_ message: String, symbol: String) -> UIView {
    let pill = UIVisualEffectView()
    if #available(iOS 26, *) {
      let glass = UIGlassEffect(style: .regular)
      glass.tintColor = UIColor.systemPink.withAlphaComponent(0.7)
      glass.isInteractive = true
      pill.effect = glass
    } else {
      pill.effect = UIBlurEffect(style: .systemThinMaterial)
      pill.contentView.backgroundColor = UIColor.systemPink.withAlphaComponent(0.85)
    }
    pill.layer.cornerRadius = 18
    pill.layer.cornerCurve = .continuous
    pill.clipsToBounds = true
    pill.translatesAutoresizingMaskIntoConstraints = false
    pill.isAccessibilityElement = true
    pill.accessibilityLabel = message
    pill.accessibilityTraits = .button
    pill.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(press)))

    let icon = UIImageView(image: UIImage(systemName: symbol))
    icon.preferredSymbolConfiguration = UIImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
    let label = UILabel()
    label.text = message
    label.font = .systemFont(ofSize: 14, weight: .semibold)
    label.textColor = .white
    let content = UIStackView(arrangedSubviews: [icon, label])
    content.spacing = 6
    content.alignment = .center
    content.tintColor = .white
    content.translatesAutoresizingMaskIntoConstraints = false
    pill.contentView.addSubview(content)
    NSLayoutConstraint.activate([
      pill.heightAnchor.constraint(equalToConstant: 36),
      content.centerYAnchor.constraint(equalTo: pill.contentView.centerYAnchor),
      content.leadingAnchor.constraint(equalTo: pill.contentView.leadingAnchor, constant: 14),
      content.trailingAnchor.constraint(equalTo: pill.contentView.trailingAnchor, constant: -16),
    ])
    return pill
  }

  @objc private func press() {
    onPress?()
  }
}

/// Passes touches outside the pill through to the app.
private final class PassthroughWindow: UIWindow {
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    let view = super.hitTest(point, with: event)
    return view === rootViewController?.view ? nil : view
  }
}
#endif
