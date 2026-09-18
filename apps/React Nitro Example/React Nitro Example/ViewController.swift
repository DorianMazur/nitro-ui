//
//  ViewController.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import UIKit

class ViewController: UIViewController {
  private static weak var current: ViewController?
  private static var text = ""
  private let label = UILabel()

  static func setExampleText(_ text: String) {
    Self.text = text
    current?.label.text = text
  }

  override func viewDidLoad() {
    super.viewDidLoad()

    Self.current = self
    label.text = Self.text
    label.font = .preferredFont(forTextStyle: .title2)
    label.textAlignment = .center
    label.numberOfLines = 0
    label.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(label)
    NSLayoutConstraint.activate([
      label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      label.leadingAnchor.constraint(greaterThanOrEqualTo: view.layoutMarginsGuide.leadingAnchor),
      label.trailingAnchor.constraint(lessThanOrEqualTo: view.layoutMarginsGuide.trailingAnchor),
    ])
  }


}
