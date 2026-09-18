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

final class BundleLoadingView: UIView {
  static let shared = BundleLoadingView()

  private let height: CGFloat = 180
  private let blur = UIVisualEffectView(effect: UIBlurEffect(style: .regular))
  private let gradient = CAGradientLayer()
  private let label = UILabel()
  private var blurFilter: NSObject?
  private weak var backdropLayer: CALayer?
  private var overlayWindow: UIWindow?
  private var showing = false
  private var displayLink: CADisplayLink?
  private var progress = 0.0
  private var from = 0.0
  private var target = 0.0
  private var started = 0.0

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
    label.alpha = 0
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
    guard let window, blurFilter == nil else { return }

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
    filter.setValue(40 * progress, forKey: "inputRadius")
    filter.setValue(true, forKey: "inputNormalizeEdges")
    backdrop.layer.filters = [filter]
    // Keep the nearly unblurred content at the screen's resolution.
    backdrop.layer.setValue(window.traitCollection.displayScale, forKey: "scale")
    blur.subviews.first(where: { NSStringFromClass(type(of: $0)).lowercased().contains("subview") })?.isHidden = true
    blurFilter = filter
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
    // Let a fast update finish fading in before fading out.
    if displayLink == nil { animate(to: 0) }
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

  private func animate(to value: Double) {
    guard target != value else { return }
    from = progress
    target = value
    started = CACurrentMediaTime()
    displayLink?.invalidate()
    let link = CADisplayLink(target: self, selector: #selector(tick))
    displayLink = link
    link.add(to: .main, forMode: .common)
  }

  @objc private func tick(_ link: CADisplayLink) {
    let time = min(max((link.timestamp - started) / 0.25, 0), 1)
    let eased = time * time * (3 - 2 * time)
    progress = from + (target - from) * eased
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    gradient.opacity = Float(progress)
    label.alpha = progress
    // Replacing the filter tells Core Animation to render the new radius.
    if let filter = blurFilter?.copy() as? NSObject {
      filter.setValue(40 * progress, forKey: "inputRadius")
      backdropLayer?.filters = [filter]
    }
    CATransaction.commit()

    guard time == 1 else { return }
    link.invalidate()
    displayLink = nil
    guard !showing else { return }
    if target == 1 {
      animate(to: 0)
    } else {
      overlayWindow?.isHidden = true
      removeFromSuperview()
      overlayWindow = nil
    }
  }
}
#endif
