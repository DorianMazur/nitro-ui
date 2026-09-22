#if DEBUG
import UIKit

final class ErrorStackView: UIStackView {
  init() {
    super.init(frame: .zero)
    axis = .vertical
    spacing = 8
  }

  required init(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  func update(_ frames: [ErrorStackFrame]) {
    arrangedSubviews.forEach { $0.removeFromSuperview() }
    let title = UILabel()
    title.text = "Call Stack"
    title.font = .preferredFont(forTextStyle: .headline)
    title.adjustsFontForContentSizeCategory = true
    addArrangedSubview(title)
    for frame in frames where frame.internal == false { addArrangedSubview(row(frame)) }
    let framework = frames.filter(\.internal)
    if framework.isEmpty == false {
      let rows = UIStackView(arrangedSubviews: framework.map(row))
      rows.axis = .vertical
      rows.spacing = 8
      rows.isHidden = true
      var style = UIButton.Configuration.plain()
      style.title = "Framework frames (\(framework.count))"
      style.image = UIImage(systemName: "chevron.right")
      style.preferredSymbolConfigurationForImage = .init(pointSize: 11, weight: .medium)
      style.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
        var attributes = attributes
        attributes.font = UIFont.preferredFont(forTextStyle: .footnote)
        return attributes
      }
      style.imagePadding = 6
      style.baseForegroundColor = .secondaryLabel
      let toggle = UIButton(configuration: style)
      toggle.contentHorizontalAlignment = .leading
      toggle.addAction(UIAction { [weak self, weak rows, weak toggle] _ in
        guard let rows else { return }
        self?.superview?.layoutIfNeeded()
        let expanded = rows.isHidden
        UIView.animate(withDuration: 0.22, delay: 0, options: [.beginFromCurrentState, .curveEaseInOut]) {
          rows.isHidden = expanded == false
          toggle?.imageView?.transform = expanded ? CGAffineTransform(rotationAngle: .pi / 2) : .identity
          self?.superview?.layoutIfNeeded()
        }
      }, for: .touchUpInside)
      addArrangedSubview(toggle)
      addArrangedSubview(rows)
    }
    if frames.isEmpty {
      let empty = UILabel()
      empty.text = "No call stack available."
      empty.font = .preferredFont(forTextStyle: .subheadline)
      empty.textColor = .secondaryLabel
      addArrangedSubview(empty)
    }
  }

  private func row(_ frame: ErrorStackFrame) -> UIButton {
    var style = UIButton.Configuration.plain()
    style.title = frame.name
    style.subtitle = "\(frame.file):\(frame.line):\(frame.column)"
    style.titleLineBreakMode = .byTruncatingMiddle
    style.subtitleLineBreakMode = .byTruncatingMiddle
    style.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
      var attributes = attributes
      attributes.font = UIFont.preferredFont(forTextStyle: .subheadline)
      attributes.foregroundColor = UIColor.label
      return attributes
    }
    style.subtitleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
      var attributes = attributes
      attributes.font = UIFont.preferredFont(forTextStyle: .caption1)
      attributes.foregroundColor = UIColor.secondaryLabel
      return attributes
    }
    style.titlePadding = 4
    style.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12)
    style.background.backgroundColor = .tertiarySystemFill
    style.background.cornerRadius = 12
    let button = UIButton(configuration: style)
    button.contentHorizontalAlignment = .leading
    button.isUserInteractionEnabled = frame.editorLocation != nil
    if let location = frame.editorLocation {
      button.addAction(UIAction { _ in ErrorEditor.open(location) }, for: .touchUpInside)
    }
    return button
  }
}
#endif
