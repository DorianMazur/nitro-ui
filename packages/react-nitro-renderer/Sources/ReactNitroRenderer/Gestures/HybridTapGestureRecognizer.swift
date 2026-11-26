//
//  HybridTapGestureRecorgnizer.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec, HybridGestureRecognizer, UIGestureRecognizerDelegate {
  var gestureRecognizer: UITapGestureRecognizer = UITapGestureRecognizer()
  weak var owner: (any View)?
  var onTap: any Callback<any HybridTapGestureRecognizerSpec, Void>?
  
  override init() throws {
    try super.init()
    gestureRecognizer.delegate = self
    let action = #selector(handleTap(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func gestureRecognizer(_ gesture: UIGestureRecognizer, shouldRequireFailureOf other: UIGestureRecognizer) -> Bool {
    guard let tap = other as? UITapGestureRecognizer,
          tap.view === gesture.view,
          tap.numberOfTouchesRequired == gestureRecognizer.numberOfTouchesRequired else { return false }
    return tap.numberOfTapsRequired > gestureRecognizer.numberOfTapsRequired
  }

  func dispose() {
    onTap = nil
    disposeGestureRecognizer()
  }
  
  var location: Point {
    let position = gestureRecognizer.location(in: gestureRecognizer.view)
    return Point(position)
  }

  var numberOfTapsRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTapsRequired)
    }
    set {
      gestureRecognizer.numberOfTapsRequired = Int(newValue)
    }
  }
  
  var numberOfTouchesRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTouchesRequired)
    }
    set {
      gestureRecognizer.numberOfTouchesRequired = Int(newValue)
    }
  }
  
  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) throws {
    try self.onTap?.callSync(self)
  }
}
