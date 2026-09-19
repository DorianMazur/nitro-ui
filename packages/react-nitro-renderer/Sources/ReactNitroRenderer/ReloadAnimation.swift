#if DEBUG
import UIKit

final class ReloadAnimation {
  static let shared = ReloadAnimation()

  private var overlay: UIWindow?
  private var content: UIView?
  private var loadingLabel: UILabel?
  private var mode: ReloadMode?
  private var readyAt: CFTimeInterval = 0
  private var dismissal: DispatchWorkItem?
  private var finishing = false

  private var appWindow: UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .first(where: \.isKeyWindow)
  }

  func show(mode: ReloadMode) {
    dismissal?.cancel()
    if overlay != nil && self.mode == mode && finishing == false { return }
    remove()
    // There is no app to animate during the first launch.
    guard let appWindow, let scene = appWindow.windowScene else { return }

    let window = UIWindow(windowScene: scene)
    window.windowLevel = .normal + 1
    window.isUserInteractionEnabled = mode == .reload
    let controller = UIViewController()
    controller.view.backgroundColor = mode == .reload ? .black : .clear
    window.rootViewController = controller

    let view: UIView
    if mode == .reload {
      let container = UIView(frame: window.bounds)
      container.backgroundColor = .black
      container.layer.cornerCurve = .continuous
      container.layer.cornerRadius = scene.screen.displayCornerRadius
      container.clipsToBounds = true
      updateSnapshot(in: container, afterScreenUpdates: false)
      view = container
    } else {
      view = ReloadGlowView(frame: window.bounds)
    }
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    controller.view.addSubview(view)
    overlay = window
    content = view
    self.mode = mode
    let duration = mode == .reload ? 0.35 : 0.4
    readyAt = CACurrentMediaTime() + duration
    window.isHidden = false

    if mode == .reload {
      let scale: CGFloat = 0.84
      let label = UILabel()
      label.text = "Loading JS bundle"
      label.font = .systemFont(ofSize: 14, weight: .medium)
      label.textColor = .white
      label.alpha = 0
      label.translatesAutoresizingMaskIntoConstraints = false
      controller.view.addSubview(label)
      NSLayoutConstraint.activate([
        label.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
        // Halfway between the scaled app's bottom edge and the screen's bottom edge.
        NSLayoutConstraint(
          item: label, attribute: .centerY, relatedBy: .equal,
          toItem: controller.view, attribute: .bottom, multiplier: (3 + scale) / 4, constant: 0
        ),
      ])
      loadingLabel = label
      UIView.animate(withDuration: duration, delay: 0, usingSpringWithDamping: 0.98, initialSpringVelocity: 0) {
        view.transform = CGAffineTransform(scaleX: scale, y: scale)
        label.alpha = 1
      }
    } else {
      let pulse = CABasicAnimation(keyPath: "opacity")
      pulse.fromValue = 0
      pulse.toValue = 1
      pulse.duration = duration
      pulse.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
      pulse.autoreverses = true
      pulse.repeatCount = .infinity
      view.layer.add(pulse, forKey: "pulse")
    }
    // Submit before JavaScript can block the main thread.
    CATransaction.flush()
  }

  func hide() {
    dismissal?.cancel()
    let work = DispatchWorkItem { [self] in finish() }
    dismissal = work
    DispatchQueue.main.asyncAfter(deadline: .now() + max(0, readyAt - CACurrentMediaTime()), execute: work)
  }

  private func finish() {
    dismissal = nil
    guard let overlay, let content else { return }
    finishing = true
    if mode == .reload {
      // The new runtime has registered its window by the time this runs.
      updateSnapshot(in: content, afterScreenUpdates: true)
    }
    UIView.animate(withDuration: 0.3, delay: 0, options: .curveEaseInOut, animations: {
      content.transform = .identity
      self.loadingLabel?.alpha = 0
      // Fade the parent so the pulse keeps moving smoothly underneath.
      if self.mode == .refresh { overlay.rootViewController?.view.alpha = 0 }
    }, completion: { _ in
      if self.overlay === overlay { self.remove() }
    })
  }

  private func updateSnapshot(in view: UIView, afterScreenUpdates: Bool) {
    guard let snapshot = appWindow?.snapshotView(afterScreenUpdates: afterScreenUpdates) else { return }
    view.subviews.forEach { $0.removeFromSuperview() }
    snapshot.frame = view.bounds
    snapshot.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(snapshot)
  }

  private func remove() {
    dismissal?.cancel()
    dismissal = nil
    overlay?.isHidden = true
    overlay = nil
    content = nil
    loadingLabel = nil
    finishing = false
  }
}
#endif
