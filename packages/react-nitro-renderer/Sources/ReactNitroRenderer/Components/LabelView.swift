internal import NitroModules
internal import UIKit

final class LabelView: UILabel, UITextViewDelegate {
  private var richContent: UITextView?
  var linkHandler: (any Callback<String, Void>)?
  var contentInsets: UIEdgeInsets = .zero {
    didSet {
      guard contentInsets != oldValue else { return }
      setNeedsLayout()
      setNeedsDisplay()
    }
  }

  func showAttributedParagraph(_ text: NSAttributedString) {
    let paragraph: UITextView
    if let richContent {
      paragraph = richContent
    } else {
      paragraph = UITextView()
      paragraph.backgroundColor = .clear
      paragraph.isEditable = false
      paragraph.isScrollEnabled = false
      paragraph.textContainerInset = .zero
      paragraph.textContainer.lineFragmentPadding = 0
      paragraph.adjustsFontForContentSizeCategory = false
      paragraph.linkTextAttributes = [:]
      paragraph.delegate = self
      richContent = paragraph
      addSubview(paragraph)
      isAccessibilityElement = false
      isUserInteractionEnabled = true
    }
    paragraph.textContainer.maximumNumberOfLines = numberOfLines
    paragraph.textContainer.lineBreakMode = lineBreakMode
    paragraph.attributedText = text
    setNeedsLayout()
  }

  func showPlainText(_ text: NSAttributedString) {
    if let richContent {
      richContent.removeFromSuperview()
      self.richContent = nil
      isAccessibilityElement = true
    }
    attributedText = text
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    richContent?.frame = bounds.inset(by: contentInsets)
  }

  override func drawText(in rect: CGRect) {
    guard richContent == nil else { return }
    let contentRect = rect.inset(by: contentInsets)
    super.drawText(in: contentRect)
  }

  override func sizeThatFits(_ size: CGSize) -> CGSize {
    if let richContent { return richContent.sizeThatFits(size) }
    return super.sizeThatFits(size)
  }

  private func follow(_ url: URL) {
    do {
      try linkHandler?.callSync(url.absoluteString)
    } catch {
      UIErrorHandler.report(error)
    }
  }

  @available(iOS 17.0, *)
  func textView(_ textView: UITextView, primaryActionFor textItem: UITextItem, defaultAction: UIAction) -> UIAction? {
    guard linkHandler != nil, case .link(let url) = textItem.content else { return defaultAction }
    return UIAction { [weak self] _ in self?.follow(url) }
  }

  func textView(_ textView: UITextView, shouldInteractWith url: URL, in characterRange: NSRange,
                interaction: UITextItemInteraction) -> Bool {
    guard linkHandler != nil, interaction == .invokeDefaultAction else { return true }
    follow(url)
    return false
  }
}
