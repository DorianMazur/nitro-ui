//
//  HybridPanGestureRecognizer.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 20.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridPanGestureRecognizer : HybridPanGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UIPanGestureRecognizer = UIPanGestureRecognizer()
  weak var owner: (any View)?
  var onPan: any Callback<any HybridPanGestureRecognizerSpec, Void>?
  
  override init() throws {
    try super.init()
    let action = #selector(handlePan(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
    onPan = nil
    disposeGestureRecognizer()
  }

  var maximumNumberOfTouches: Double {
    get {
      return Double(gestureRecognizer.maximumNumberOfTouches)
    }
    set {
      gestureRecognizer.maximumNumberOfTouches = Int(newValue)
    }
  }

  var simultaneousWithScrolling: Bool {
    get { gestureRecognizer.delegate === ScrollingSimultaneity.shared }
    set { gestureRecognizer.delegate = newValue ? ScrollingSimultaneity.shared : nil }
  }

  var minimumNumberOfTouches: Double {
    get {
      return Double(gestureRecognizer.minimumNumberOfTouches)
    }
    set {
      gestureRecognizer.minimumNumberOfTouches = Int(newValue)
    }
  }

  func translation(inParent: any HybridViewSpec) throws -> Point {
    let translation = gestureRecognizer.translation(in: inParent.view)
    return Point(translation)
  }

  func velocity(inParent: any HybridViewSpec) throws -> Point {
    let velocity = gestureRecognizer.velocity(in: inParent.view)
    return Point(velocity)
  }
  
  @objc private func handlePan(_ recognizer: UITapGestureRecognizer) throws {
    try self.onPan?.callSync(self)
  }
}

/// Lets a pan recognize together with any scroll view's own pan. It holds no state, so one instance serves every
/// gesture, and the static reference keeps it alive while recognizers hold their delegates weakly.
private final class ScrollingSimultaneity: NSObject, UIGestureRecognizerDelegate {
  static let shared = ScrollingSimultaneity()

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                         shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
    guard let scrollView = other.view as? UIScrollView else { return false }
    return other === scrollView.panGestureRecognizer
  }
}
