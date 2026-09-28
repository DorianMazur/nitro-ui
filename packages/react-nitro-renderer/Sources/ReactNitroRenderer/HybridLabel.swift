import NitroModulesAppleSwift
import UIKit
import yoga

class HybridLabel: HybridLabelSpec, View {
  let view: UILabel
  let yogaNode: YGNode

  override init() {
    let label = UILabel()
    label.numberOfLines = 0
    label.lineBreakMode = .byTruncatingTail
    view = label
    yogaNode = YGNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == .undefined ? CGFloat.greatestFiniteMagnitude : CGFloat(width)
      let availableHeight = heightMode == .undefined ? CGFloat.greatestFiniteMagnitude : CGFloat(height)
      let constraint = CGSize(width: availableWidth, height: availableHeight)
      let measured = label.sizeThatFits(constraint)
      let roundedWidth = measured.width.rounded(.up)
      let roundedHeight = measured.height.rounded(.up)
      var resultWidth = Float(roundedWidth)
      var resultHeight = Float(roundedHeight)
      if widthMode == .exactly { resultWidth = width }
      if widthMode == .atMost { resultWidth = min(resultWidth, width) }
      if heightMode == .exactly { resultHeight = height }
      if heightMode == .atMost { resultHeight = min(resultHeight, height) }
      return YGSize(width: resultWidth, height: resultHeight)
    })
    super.init()
  }

  var text: String? { didSet { updateText() } }
  var color: Double = 0x000000ff { didSet { updateText() } }
  var fontSize: Double = 17 { didSet { updateText() } }
  var fontWeight: FontWeight = .regular { didSet { updateText() } }
  var lineHeight: Double? { didSet { updateText() } }
  var numberOfLines: Double = 0 {
    didSet {
      view.numberOfLines = max(0, Int(numberOfLines))
      YGNodeMarkDirty(yogaNode.ref)
    }
  }
  var ellipsizeMode: EllipsizeMode = .tail { didSet { updateText() } }

  private func updateText() {
    let weight: UIFont.Weight
    switch fontWeight {
    case .regular: weight = .regular
    case .medium: weight = .medium
    case .semibold: weight = .semibold
    case .bold: weight = .bold
    default: preconditionFailure("Unsupported font weight")
    }
    view.font = UIFont.systemFont(ofSize: fontSize, weight: weight)
    let rgba = UInt32(color)
    let textColor = UIColor(rgba: rgba)
    view.textColor = textColor
    let paragraph = NSMutableParagraphStyle()
    paragraph.lineBreakMode = ellipsizeMode == .tail ? .byTruncatingTail : .byClipping
    if let lineHeight {
      paragraph.minimumLineHeight = lineHeight
      paragraph.maximumLineHeight = lineHeight
    }
    let attributes: [NSAttributedString.Key: Any] = [
      .font: view.font as Any,
      .foregroundColor: textColor,
      .paragraphStyle: paragraph,
    ]
    view.attributedText = NSAttributedString(string: text ?? "", attributes: attributes)
    YGNodeMarkDirty(yogaNode.ref)
  }
}
