import UIKit

class HybridLinearGradient: HybridLinearGradientSpec, View {
  final class GradientView: UIView {
    override class var layerClass: AnyClass { CAGradientLayer.self }
    var gradient: CAGradientLayer { layer as! CAGradientLayer }
  }
  let view = GradientView()
  let yogaNode = YGNode()

  override init() {
    super.init()
    view.gradient.startPoint = CGPoint(x: 0.5, y: 0)
    view.gradient.endPoint = CGPoint(x: 0.5, y: 1)
  }

  var colors: [Double] = [] {
    didSet {
      view.gradient.colors = colors.map { value in
        let rgba = UInt32(value)
        let color = UIColor(rgba: rgba)
        return color.cgColor
      }
    }
  }
  var locations: [Double]? {
    didSet { view.gradient.locations = locations?.map { NSNumber(value: $0) } }
  }
  var start = Point(x: 0.5, y: 0) {
    didSet { view.gradient.startPoint = CGPoint(x: start.x, y: start.y) }
  }
  var end = Point(x: 0.5, y: 1) {
    didSet { view.gradient.endPoint = CGPoint(x: end.x, y: end.y) }
  }
}
