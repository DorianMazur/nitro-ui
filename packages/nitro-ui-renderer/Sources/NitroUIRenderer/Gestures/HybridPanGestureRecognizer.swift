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
  private let direction = PanDirection()
  weak var owner: (any HybridViewSpec)?
  var onPan: any Callback<(any HybridPanGestureRecognizerSpec, any HybridViewSpec), Void>?
  
  override init() throws {
    try super.init()
    gestureRecognizer.delegate = direction
    let action = #selector(handlePan(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
    onPan = nil
    disposeGestureRecognizer()
  }

  var activationAxis: PanActivationAxis {
    get { direction.axis }
    set { direction.axis = newValue }
  }

  var maximumNumberOfTouches: Double {
    get {
      return Double(gestureRecognizer.maximumNumberOfTouches)
    }
    set {
      gestureRecognizer.maximumNumberOfTouches = Int(newValue)
    }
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
  
  @objc private func handlePan(_ recognizer: UIPanGestureRecognizer) throws {
    guard let owner else { return }
    try onPan?.callSync((self, owner))
  }
}

private final class PanDirection: NSObject, UIGestureRecognizerDelegate {
  var axis: PanActivationAxis = .both

  func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
    guard axis != .both, let pan = gesture as? UIPanGestureRecognizer else { return true }
    let velocity = pan.velocity(in: pan.view)
    switch axis {
    case .vertical: return abs(velocity.y) >= abs(velocity.x)
    case .horizontal: return abs(velocity.x) >= abs(velocity.y)
    case .both: return true
    }
  }
}
