//
//  AccessibilityAttributes.swift
//  NitroUIRenderer
//

public import UIKit

/// Accessibility props that UIKit combines into one value, such as traits.
/// Each hybrid view stores one so the props can be read back and cleared.
public struct AccessibilityAttributes {
  var role: AccessibilityRole?
  /// The traits the view had before a prop first changed them, restored when the props are cleared.
  var defaultTraits: UIAccessibilityTraits?

  public init() {}
}

extension AccessibilityRole {
  var traits: UIAccessibilityTraits {
    switch self {
    case .button, .checkbox, .combobox, .menuitem, .radio, .tab:
      return .button
    case .switch, .togglebutton:
      if #available(iOS 17.0, *) {
        return .toggleButton
      }
      return .button
    case .link:
      return .link
    case .search:
      return .searchField
    case .image:
      return .image
    case .imagebutton:
      return [.image, .button]
    case .keyboardkey:
      return .keyboardKey
    case .text:
      return .staticText
    case .adjustable, .spinbutton:
      return .adjustable
    case .header:
      return .header
    case .summary:
      return .summaryElement
    case .progressbar, .timer:
      return .updatesFrequently
    case .tablist:
      return .tabBar
    case .alert, .grid, .list, .menu, .menubar, .radiogroup, .scrollbar, .toolbar:
      return []
    }
  }
}
