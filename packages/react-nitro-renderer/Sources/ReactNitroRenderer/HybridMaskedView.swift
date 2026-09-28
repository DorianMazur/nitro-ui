import UIKit
import NitroModulesAppleSwift

class HybridMaskedView: HybridMaskedViewSpec, View {
  let view = UIView()
  let yogaNode = YGNode()
  private var children: [any HybridViewSpec] = []

  func appendChild(child: any HybridViewSpec) throws {
    children.removeAll { $0 === child }
    children.append(child)
    try updateMask()
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    children.removeAll { $0 === child }
    guard let index = children.firstIndex(where: { $0 === beforeChild }) else {
      throw RuntimeError("Mask sibling is missing")
    }
    children.insert(child, at: index)
    try updateMask()
  }

  func removeChild(child: any HybridViewSpec) throws {
    children.removeAll { $0 === child }
    if let native = child as? any View { native.view.removeFromSuperview() }
    try updateMask()
  }

  private func updateMask() throws {
    view.mask = nil
    for (index, child) in children.enumerated() {
      guard let native = child as? any View else { throw RuntimeError("Expected native mask child") }
      if index == 0 {
        view.mask = native.view
      } else {
        view.addSubview(native.view)
      }
    }
  }
}
