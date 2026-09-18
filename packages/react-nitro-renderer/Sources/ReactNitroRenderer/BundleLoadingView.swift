// Blur filter access adapted from https://github.com/TimOliver/BlurUIKit.
// Copyright (c) 2024-2026 Tim Oliver
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

#if DEBUG
import UIKit

final class BundleLoadingView: UIView, CAAnimationDelegate {
  static let shared = BundleLoadingView()

  private let height: CGFloat = 180
  private let blur = UIVisualEffectView(effect: UIBlurEffect(style: .regular))
  private let gradient = CAGradientLayer()
  private let label = UILabel()
  private weak var backdropLayer: CALayer?
  private var overlayWindow: UIWindow?
  private var showing = false

  private init() {
    super.init(frame: .zero)
    autoresizingMask = [.flexibleWidth]
    blur.isHidden = true
    addSubview(blur)

    let color = UIColor(red: 0x37 / 255.0, green: 0xB4 / 255.0, blue: 1, alpha: 1)
    gradient.colors = (0...16).map {
      color.withAlphaComponent((1 + cos(CGFloat($0) / 16 * .pi)) / 2).cgColor
    }
    gradient.opacity = 0
    layer.addSublayer(gradient)

    label.textColor = UIColor(red: 0x0F / 255.0, green: 0x41 / 255.0, blue: 0x5F / 255.0, alpha: 1)
    label.font = .systemFont(ofSize: 14, weight: .medium)
    label.textAlignment = .center
    label.layer.opacity = 0
    addSubview(label)

    // The bootstrap can call show before the first scene connects.
    NotificationCenter.default.addObserver(self, selector: #selector(attach), name: UIScene.didActivateNotification, object: nil)
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  override func layoutSubviews() {
    super.layoutSubviews()
    blur.frame = bounds
    gradient.frame = bounds
    label.frame = CGRect(x: 16, y: safeAreaInsets.top - 4, width: bounds.width - 32, height: 24)
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    guard let window, backdropLayer == nil else { return }

    // UIKit's backdrop filter is undocumented; keep the gradient if it changes.
    guard let backdrop = blur.subviews.first(where: { NSStringFromClass(type(of: $0)).lowercased().contains("backdrop") }),
          let existing = backdrop.layer.filters?.first as? NSObject else { return }
    let filterClass: AnyObject = type(of: existing)
    let selector = NSSelectorFromString("filterWithType:")
    guard filterClass.responds(to: selector),
          let filter = filterClass.perform(selector, with: "variableBlur")?.takeUnretainedValue() as? NSObject else { return }

    let mask = UIGraphicsImageRenderer(size: CGSize(width: 1, height: height)).image { context in
      let colors = [UIColor.white.cgColor, UIColor.white.withAlphaComponent(0).cgColor]
      let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors as CFArray, locations: [0, 1])!
      context.cgContext.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: height), options: [])
    }
    filter.setValue(mask.cgImage, forKey: "inputMaskImage")
    filter.setValue("blur", forKey: "name")
    filter.setValue(40 * gradient.opacity, forKey: "inputRadius")
    filter.setValue(true, forKey: "inputNormalizeEdges")
    backdrop.layer.filters = [filter]
    // Keep the nearly unblurred content at the screen's resolution.
    backdrop.layer.setValue(window.traitCollection.displayScale, forKey: "scale")
    blur.subviews.first(where: { NSStringFromClass(type(of: $0)).lowercased().contains("subview") })?.isHidden = true
    backdropLayer = backdrop.layer
    blur.isHidden = false
  }

  func show(message: String) {
    label.text = message
    showing = true
    attach()
  }

  func hide() {
    showing = false
    // Finish the fade-in even when the update completes immediately.
    if gradient.opacity == 1 && gradient.animation(forKey: "opacity") != nil { return }
    animate(to: 0)
  }

  @objc private func attach() {
    guard showing else { return }
    if overlayWindow == nil {
      guard let scene = UIApplication.shared.connectedScenes.first(where: {
        $0.activationState == .foregroundActive || $0.activationState == .foregroundInactive
      }) as? UIWindowScene else { return }

      let window = UIWindow(windowScene: scene)
      window.windowLevel = .normal + 1
      window.isUserInteractionEnabled = false
      let controller = UIViewController()
      controller.view.backgroundColor = .clear
      window.rootViewController = controller
      frame = CGRect(x: 0, y: 0, width: window.bounds.width, height: height)
      controller.view.addSubview(self)
      overlayWindow = window
      window.isHidden = false
    }
    animate(to: 1)
  }

  private func animate(to value: Float) {
    guard gradient.opacity != value else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    animate(gradient, keyPath: "opacity", to: value)
    animate(label.layer, keyPath: "opacity", to: value)
    if let backdropLayer {
      animate(backdropLayer, keyPath: "filters.blur.inputRadius", to: 40 * value)
    }
    CATransaction.commit()
    // Submit before synchronous JavaScript can block the main thread.
    CATransaction.flush()
  }

  private func animate(_ layer: CALayer, keyPath: String, to value: Float) {
    let animation = CABasicAnimation(keyPath: keyPath)
    animation.fromValue = (layer.presentation() ?? layer).value(forKeyPath: keyPath)
    animation.toValue = value
    animation.duration = value == 0 ? 0.15 : 0.2
    animation.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
    if layer === gradient { animation.delegate = self }
    layer.setValue(value, forKeyPath: keyPath)
    layer.add(animation, forKey: keyPath)
  }

  func animationDidStop(_ animation: CAAnimation, finished: Bool) {
    guard finished, !showing else { return }
    if gradient.opacity == 1 {
      animate(to: 0)
      return
    }
    overlayWindow?.isHidden = true
    removeFromSuperview()
    overlayWindow = nil
  }
}
#endif
