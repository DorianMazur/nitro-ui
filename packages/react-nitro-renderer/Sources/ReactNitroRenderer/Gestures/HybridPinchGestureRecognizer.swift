internal import NitroModules
internal import UIKit

final class HybridPinchGestureRecognizer: HybridPinchGestureRecognizerSpec, HybridGestureRecognizer {
  let gestureRecognizer = UIPinchGestureRecognizer()
  weak var owner: (any View)?
  var onPinch: (any Callback<any HybridPinchGestureRecognizerSpec, Void>)?

  override init() throws {
    try super.init()
    gestureRecognizer.addTarget(self, action: #selector(handlePinch))
  }

  var scale: Double {
    return Double(gestureRecognizer.scale)
  }

  var location: Point {
    let center = gestureRecognizer.location(in: gestureRecognizer.view)
    return Point(center)
  }

  @objc private func handlePinch() throws {
    try onPinch?.callSync(self)
  }

  func dispose() {
    onPinch = nil
    disposeGestureRecognizer()
  }
}
